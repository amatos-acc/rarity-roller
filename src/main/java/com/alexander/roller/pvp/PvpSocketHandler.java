package com.alexander.roller.pvp;

import java.io.IOException;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import com.alexander.roller.account.ProgressService;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * The PvP connection, at ws://host/pvp. A WebSocket stays open in both directions, so the
 * server can push to a browser the moment something happens (an opponent rolled, the round
 * revealed) instead of the browser asking over and over.
 *
 * <p>Every message is JSON with a "type". From the browser: create, join, configure, start,
 * roll, decide (Double or Nothing: keep or reroll), react, leave. To the browser: "state" (the
 * whole room after every change, plus "pending": your own secret first roll in Double or Nothing),
 * "reaction", "left" and "error".
 *
 * <p>Each connection is one player, and the connection's id is the player's id. Closing the
 * tab closes the connection, which counts as leaving (a forfeit during a match).
 */
@Component
public class PvpSocketHandler extends TextWebSocketHandler {

    private static final Set<String> EMOJI = Set.of("😱", "🔥", "💀", "😂", "👏", "🍀");
    private static final long REACT_GAP_MILLIS = 400;   // at most about two reactions a second each

    /** Where a connection sits: which room, as which player. */
    private record Seat(WebSocketSession session, Room room) {}

    private final Map<String, WebSocketSession> sessions = new ConcurrentHashMap<>();
    private final Map<String, Seat> seats = new ConcurrentHashMap<>();
    private final Map<String, Long> lastReaction = new ConcurrentHashMap<>();
    private final RoomService rooms;
    private final JsonMapper json;
    private static final Logger log = LoggerFactory.getLogger(PvpSocketHandler.class);

    public PvpSocketHandler(RoomService rooms, JsonMapper json, ProgressService progress) {
        this.rooms = rooms;
        this.json = json;
        rooms.setListener(this::sendState);
        // Every final PvP roll joins the player's saved progress, marked PvP. A failure to save
        // is logged and never stops the match.
        rooms.setKeptRollListener((id, roll) -> {
            WebSocketSession session = sessions.get(id);
            if (session == null || session.getPrincipal() == null) return;
            try {
                progress.record(session.getPrincipal().getName(), roll, true);
            } catch (RuntimeException e) {
                log.warn("Couldn't save a PvP roll for {}", session.getPrincipal().getName(), e);
            }
        });
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        // Two threads must never write to one connection at once; this wrapper queues them.
        sessions.put(session.getId(), new ConcurrentWebSocketSessionDecorator(session, 5_000, 256 * 1024));
    }

    @Override
    protected void handleTextMessage(WebSocketSession raw, TextMessage message) {
        WebSocketSession session = sessions.get(raw.getId());
        String id = raw.getId();
        try {
            JsonNode msg = json.readTree(message.getPayload());
            String type = msg.path("type").asString("");
            switch (type) {
                case "create" -> sit(session, rooms.create());
                case "join" -> sit(session, rooms.find(msg.path("code").asString("")));
                case "configure" -> {
                    Mode mode = parseMode(msg.path("mode").asString(""));
                    int bestOf = msg.path("bestOf").asInt(3);
                    rooms.update(seat(id).room(), r -> r.configure(id, mode, bestOf));
                }
                case "start" -> rooms.update(seat(id).room(), r -> r.start(id));
                case "roll" -> rooms.update(seat(id).room(), r -> r.roll(id));
                case "decide" -> {
                    boolean reroll = msg.path("reroll").asBoolean(false);
                    rooms.update(seat(id).room(), r -> r.decide(id, reroll));
                }
                case "react" -> react(id, msg.path("emoji").asString(""));
                case "leave" -> {
                    stand(id);
                    send(session, Map.of("type", "left"));
                }
                default -> throw new IllegalArgumentException("Unknown message: " + type);
            }
        } catch (IllegalArgumentException | IllegalStateException e) {
            send(session, Map.of("type", "error", "message", e.getMessage()));
        } catch (JacksonException e) {
            send(session, Map.of("type", "error", "message", "That message wasn't understood."));
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        stand(session.getId());
        sessions.remove(session.getId());
        lastReaction.remove(session.getId());
    }

    /**
     * Puts a connection in a room under the player's account name. Only logged-in players can
     * open the connection (SecurityConfig), and the name comes from that login, not from the
     * message, so nobody can play under someone else's name. The seat comes first so the new
     * player gets the first state too.
     */
    private void sit(WebSocketSession session, Room room) {
        String name = session.getPrincipal() == null ? "" : session.getPrincipal().getName();
        if (seats.containsKey(session.getId())) throw new IllegalStateException("You're already in a room.");
        seats.put(session.getId(), new Seat(session, room));
        try {
            rooms.update(room, r -> r.join(session.getId(), name));
        } catch (RuntimeException e) {
            seats.remove(session.getId());
            rooms.update(room, r -> {});   // drops the room again if it was a new, empty one
            throw e;
        }
    }

    /** Takes a connection out of its room, if it is in one. */
    private void stand(String id) {
        Seat seat = seats.remove(id);
        if (seat != null) rooms.update(seat.room(), r -> r.leave(id));
    }

    private Seat seat(String id) {
        Seat seat = seats.get(id);
        if (seat == null) throw new IllegalStateException("Join a room first.");
        return seat;
    }

    private static Mode parseMode(String name) {
        try {
            return Mode.valueOf(name);
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Unknown game mode: " + name);
        }
    }

    private void react(String id, String emoji) {
        Seat seat = seat(id);
        if (!EMOJI.contains(emoji)) return;
        long now = System.currentTimeMillis();
        Long last = lastReaction.put(id, now);
        if (last != null && now - last < REACT_GAP_MILLIS) return;   // too fast: quietly dropped
        Map<String, Object> out = Map.of("type", "reaction", "playerId", id, "emoji", emoji,
                "name", String.valueOf(seat.room().nameOf(id)));
        seats.forEach((sid, s) -> { if (s.room() == seat.room()) send(s.session(), out); });
    }

    /** Sends every player in the room its new state, each with their own player id as "you". */
    private void sendState(Room room) {
        Room.RoomView view = room.view();
        seats.forEach((sid, s) -> {
            // "now" is the server's clock, so browsers can count down to the deadline even if their own clock is off.
            if (s.room() == room) {
                Map<String, Object> out = new HashMap<>();
                out.put("type", "state");
                out.put("you", sid);
                out.put("room", view);
                out.put("now", System.currentTimeMillis());
                out.put("pending", room.pendingRoll(sid));   // null unless they're deciding; nobody else gets it
                send(s.session(), out);
            }
        });
    }

    private void send(WebSocketSession session, Object payload) {
        if (session == null || !session.isOpen()) return;
        try {
            session.sendMessage(new TextMessage(json.writeValueAsString(payload)));
        } catch (IOException | IllegalStateException e) {
            // The connection broke while sending; afterConnectionClosed will tidy up.
        }
    }
}
