package com.alexander.roller.pvp;

import java.security.SecureRandom;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.function.BiConsumer;
import java.util.function.Consumer;
import java.util.random.RandomGenerator;

import org.springframework.stereotype.Service;

import com.alexander.roller.api.RollController.CategoryView;
import com.alexander.roller.api.RollController.RollResponse;
import com.alexander.roller.api.RollViews;
import com.alexander.roller.rarity.RarityEngine;
import com.alexander.roller.roll.RollService;

/**
 * Keeps every open room, by code, and runs their timers. Rooms live only in memory: they
 * vanish when the last player leaves or the server restarts.
 *
 * <p>Every change to a room goes through {@link #update}, which makes the change, sets the
 * room's next timer, and then tells the listener (the WebSocket handler) to send everyone
 * the new state. Timers come back through {@code update} too, so nothing is ever missed.
 */
@Service
public class RoomService {

    // Letters only, without I and O, which are easy to confuse with 1 and 0.
    private static final String LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    private static final int CODE_LENGTH = 6;

    /** ConcurrentHashMap is a map that many threads can use at once without breaking. */
    private final Map<String, Room> rooms = new ConcurrentHashMap<>();
    /** The stamp each room's pending timer was set for, so one phase never gets two timers. */
    private final Map<String, Integer> timed = new ConcurrentHashMap<>();

    /** One background thread that runs every room's timers. */
    private final ScheduledExecutorService timer = Executors.newSingleThreadScheduledExecutor(task -> {
        Thread t = new Thread(task, "pvp-timer");
        t.setDaemon(true);   // never keeps the server from shutting down
        return t;
    });

    private final RollService rollService;
    private final RollViews views;
    private final List<CategoryView> bountyPool;
    private final RandomGenerator random = new SecureRandom();
    private volatile Consumer<Room> listener = room -> {};
    private volatile BiConsumer<String, RollResponse> keptRolls = (id, roll) -> {};

    public RoomService(RollService rollService, RollViews views, RarityEngine rarity) {
        this.rollService = rollService;
        this.views = views;
        // Bounty categories: any of them. Each round picks one with a chance of 1 / points
        // (Room.weightedPick), so common categories come up most and rare ones now and then.
        this.bountyPool = rarity.categories().stream().map(views::view).toList();
    }

    /** Who to tell after a room changes. The WebSocket handler sets this to "send everyone the state". */
    public void setListener(Consumer<Room> listener) {
        this.listener = listener;
    }

    /** Who to tell about every final PvP roll. The WebSocket handler sets this to "save it". */
    public void setKeptRollListener(BiConsumer<String, RollResponse> keptRolls) {
        this.keptRolls = keptRolls;
    }

    /** Opens a new, empty room with a code nobody else is using. */
    public Room create() {
        while (true) {
            StringBuilder code = new StringBuilder();
            for (int i = 0; i < CODE_LENGTH; i++) code.append(LETTERS.charAt(random.nextInt(LETTERS.length())));
            Room room = new Room(code.toString(), () -> views.describe(rollService.roll()), bountyPool,
                    random, System::currentTimeMillis);
            room.whenKept((id, roll) -> keptRolls.accept(id, roll));
            // putIfAbsent only adds it if the code is free, in one step no other thread can split.
            if (rooms.putIfAbsent(room.code(), room) == null) return room;
        }
    }

    /** The room with this code. Codes are forgiving: spaces and lower case are fine. */
    public Room find(String code) {
        String clean = code == null ? "" : code.replaceAll("\\s", "").toUpperCase();
        Room room = rooms.get(clean);
        if (room == null) {
            throw new IllegalArgumentException(clean.isEmpty() ? "Type a room code first."
                    : "There's no room " + clean + ". Check the code and try again.");
        }
        return room;
    }

    /** Makes one change to a room, sets its timers, and tells everyone in it. */
    public void update(Room room, Consumer<Room> change) {
        change.accept(room);   // Room's methods lock the room themselves
        if (room.isEmpty()) {
            rooms.remove(room.code());
            timed.remove(room.code());
            return;
        }
        schedule(room);
        listener.accept(room);
    }

    public int openRooms() {
        return rooms.size();
    }

    /** Sets the timer for the room's current phase, unless that phase already has one. */
    private void schedule(Room room) {
        int stamp = room.stamp();
        Room.Phase phase = room.phase();
        if (phase == Room.Phase.LOBBY) return;
        Integer already = timed.put(room.code(), stamp);
        if (already != null && already == stamp) return;

        long when = phase == Room.Phase.ROLLING ? room.deadline() : room.nextAt();
        long wait = Math.max(0, when - System.currentTimeMillis());
        timer.schedule(() -> {
            try {
                if (phase == Room.Phase.ROLLING) update(room, r -> r.timeUp(stamp));
                else update(room, r -> r.advance(stamp));
            } catch (RuntimeException e) {
                // A timer must never die quietly and freeze the room; log it and carry on.
                System.err.println("PvP timer error in room " + room.code() + ": " + e);
            }
        }, wait, TimeUnit.MILLISECONDS);
    }
}
