package com.alexander.roller.pvp;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.LongSupplier;
import java.util.function.Supplier;
import java.util.random.RandomGenerator;

import com.alexander.roller.api.RollController.CategoryView;
import com.alexander.roller.api.RollController.RollResponse;

/**
 * One PvP room: its players, settings and the match being played. This is where every
 * rule lives, and it knows nothing about WebSockets, so tests can play whole matches with it.
 *
 * <p>A match goes LOBBY → ROLLING → REVEAL → ROLLING → ... → back to LOBBY. In ROLLING
 * everyone presses Roll (or is rolled for after {@link #ROLL_MILLIS}); in REVEAL the cards
 * show and the effects play, then the next round starts by itself.
 *
 * <p><b>Thread safety.</b> Players act at the same moment from different connections, and
 * timers fire on their own thread, so several threads can reach one room at once. Every
 * public method is {@code synchronized}: a thread must hold this room's lock to run one, so
 * they take turns and the room is never seen half-changed.
 */
public class Room {

    public static final int MAX_PLAYERS = 8;
    public static final long ROLL_MILLIS = 15_000;
    public static final List<Integer> LENGTHS = List.of(1, 3, 5, 7);
    static final long SPIN_MILLIS = 2_400;     // the shortest spin
    static final long SETTLE_MILLIS = 450;     // the last digit's bounce
    static final long FLIP_MILLIS = 1_000;     // between one card opening and the next
    static final long TIE_MILLIS = 3_000;      // time to read "exact tie" before the sudden death
    static final int NAME_LENGTH = 16;

    public enum Phase { LOBBY, ROLLING, REVEAL }

    // ---------- What the browsers receive (a snapshot of the room) ----------

    public record PlayerView(String id, String name, int wins, int matchesWon, boolean contender, boolean rolled) {}

    /** One player's roll in the last round. Names are copied in, so a player who left still shows. */
    public record RollView(String playerId, String name, RollResponse roll, boolean bountyHit) {}

    /**
     * One finished round, plus how to reveal it: every card spins for spinMillis while its
     * digits lock in place by place, then the cards open one by one in revealOrder (the worst
     * first), flipMillis apart. The winners open last, together.
     */
    public record RoundView(int number, boolean suddenDeath, List<RollView> rolls, List<String> winnerIds, boolean tie,
                            List<String> revealOrder, long spinMillis, long flipMillis) {}

    public record Standing(String name, int wins) {}

    /** How the last match ended: standings best first, and who left if it ended by forfeit. */
    public record MatchView(List<Standing> standings, String winner, String forfeitBy) {}

    public record RoomView(String code, String hostId, Phase phase, Mode mode, String modeLabel, String modeRules,
                           int bestOf, int round, boolean suddenDeath, long deadline, long nextAt, CategoryView bounty,
                           List<PlayerView> players, RoundView lastRound, MatchView lastMatch) {}

    private static final class Player {
        final String id;
        final String name;
        int wins;         // rounds won in this match
        int matchesWon;   // matches won in this room: the series score

        Player(String id, String name) {
            this.id = id;
            this.name = name;
        }
    }

    // ---------- State ----------

    private final String code;
    private final Supplier<RollResponse> dice;   // makes and describes one server roll
    private final List<CategoryView> bountyPool;
    private final RandomGenerator random;
    private final LongSupplier clock;

    private final Map<String, Player> players = new LinkedHashMap<>();   // in joining order
    private String hostId;
    private Mode mode = Mode.CLASSIC;
    private int bestOf = 3;

    private Phase phase = Phase.LOBBY;
    private int round;
    private boolean suddenDeath;
    private final Set<String> contenders = new LinkedHashSet<>();   // who rolls this time
    private final Map<String, RollResponse> rolls = new LinkedHashMap<>();
    private CategoryView bounty;
    private long deadline;   // when ROLLING ends (epoch milliseconds)
    private long nextAt;     // when REVEAL ends
    private RoundView lastRound;
    private MatchView lastMatch;

    // What happens when the reveal ends.
    private boolean matchOver;
    private List<String> tiebreak;   // players in the coming sudden death, or null

    /** Counts every phase change, so a timer set for an old phase can tell it is out of date. */
    private int stamp;

    public Room(String code, Supplier<RollResponse> dice, List<CategoryView> bountyPool,
                RandomGenerator random, LongSupplier clock) {
        this.code = code;
        this.dice = dice;
        this.bountyPool = bountyPool;
        this.random = random;
        this.clock = clock;
    }

    // ---------- Joining and leaving ----------

    /** Adds a player and returns the name they got (made unique within the room). */
    public synchronized String join(String id, String wantedName) {
        if (phase != Phase.LOBBY) {
            throw new IllegalStateException("That room is in the middle of a match. Try again when it ends.");
        }
        if (players.size() >= MAX_PLAYERS) {
            throw new IllegalStateException("That room is full (" + MAX_PLAYERS + " players).");
        }
        String base = cleanName(wantedName);
        String name = base;
        for (int n = 2; nameTaken(name); n++) name = base + " " + n;
        players.put(id, new Player(id, name));
        if (hostId == null) hostId = id;
        return name;
    }

    /** Trims a nickname to something safe to show: one line, at most 16 characters. */
    static String cleanName(String wanted) {
        String name = wanted == null ? "" : wanted.strip().replaceAll("\\s+", " ");
        if (name.length() > NAME_LENGTH) name = name.substring(0, NAME_LENGTH).strip();
        return name.isEmpty() ? "Player" : name;
    }

    private boolean nameTaken(String name) {
        return players.values().stream().anyMatch(p -> p.name.equalsIgnoreCase(name));
    }

    /**
     * Removes a player. During a match that is a forfeit: with fewer than two players left the
     * match ends at once, otherwise the others play on without them.
     */
    public synchronized void leave(String id) {
        Player gone = players.remove(id);
        if (gone == null) return;
        if (id.equals(hostId)) hostId = players.isEmpty() ? null : players.keySet().iterator().next();
        if (phase == Phase.LOBBY) return;

        if (players.size() < 2) {
            finishMatch(gone.name);
            return;
        }
        contenders.remove(id);
        rolls.remove(id);
        if (tiebreak != null) {
            tiebreak = tiebreak.stream().filter(p -> !p.equals(id)).toList();
        }
        if (phase == Phase.ROLLING) {
            if (contenders.isEmpty()) {
                startRolling(players.keySet(), false);   // everyone in the sudden death left
            } else if (rolls.keySet().containsAll(contenders)) {
                resolve();                               // they were the last one we waited for
            }
        }
    }

    public synchronized boolean isEmpty() {
        return players.isEmpty();
    }

    // ---------- The host's controls ----------

    public synchronized void configure(String by, Mode newMode, int newBestOf) {
        requireHost(by);
        requireLobby();
        if (newMode == null) throw new IllegalArgumentException("Pick a game mode.");
        if (!LENGTHS.contains(newBestOf)) throw new IllegalArgumentException("Matches are best of 1, 3, 5 or 7.");
        mode = newMode;
        bestOf = newBestOf;
    }

    public synchronized void start(String by) {
        requireHost(by);
        requireLobby();
        if (players.size() < 2) throw new IllegalStateException("You need at least 2 players to start.");
        players.values().forEach(p -> p.wins = 0);
        round = 1;
        lastRound = null;
        lastMatch = null;
        startRolling(players.keySet(), false);
    }

    private void requireHost(String by) {
        if (!by.equals(hostId)) throw new IllegalStateException("Only the host can do that.");
    }

    private void requireLobby() {
        if (phase != Phase.LOBBY) throw new IllegalStateException("Wait until the match is over.");
    }

    // ---------- Playing a round ----------

    private void startRolling(Set<String> who, boolean sudden) {
        phase = Phase.ROLLING;
        suddenDeath = sudden;
        contenders.clear();
        contenders.addAll(who);
        rolls.clear();
        if (mode == Mode.BOUNTY && !sudden) bounty = pickBounty();   // a sudden death keeps the round's bounty
        if (mode != Mode.BOUNTY) bounty = null;
        deadline = clock.getAsLong() + ROLL_MILLIS;
        nextAt = 0;
        matchOver = false;
        tiebreak = null;
        stamp++;
    }

    private CategoryView pickBounty() {
        CategoryView pick;
        do {
            pick = weightedPick(bountyPool, random);
        } while (bountyPool.size() > 1 && bounty != null && pick.id().equals(bounty.id()));
        return pick;
    }

    /**
     * Picks a bounty with a chance of 1 / points for each category, so common categories come
     * up most: one worth 10 times the points is 10 times less likely. Every category can still
     * be picked.
     *
     * <p>How a weighted pick works: line the weights up end to end, throw a dart at a random
     * spot along the whole line, and take the category whose stretch it lands in.
     */
    static CategoryView weightedPick(List<CategoryView> pool, RandomGenerator random) {
        double total = 0;
        for (CategoryView c : pool) total += 1 / c.points();
        double dart = random.nextDouble() * total;
        for (CategoryView c : pool) {
            dart -= 1 / c.points();
            if (dart < 0) return c;
        }
        return pool.get(pool.size() - 1);   // only reached through rounding at the very end
    }

    /** A player presses Roll. The server makes the roll, and keeps it secret until everyone has rolled. */
    public synchronized void roll(String id) {
        if (phase != Phase.ROLLING) throw new IllegalStateException("Wait for the next round.");
        if (!contenders.contains(id)) throw new IllegalStateException("You sit this sudden death out.");
        if (rolls.containsKey(id)) return;   // already rolled: a double click changes nothing
        rolls.put(id, dice.get());
        if (rolls.keySet().containsAll(contenders)) resolve();
    }

    /** The roll timer ran out: roll for anyone who hasn't. Ignored if the round already moved on. */
    public synchronized void timeUp(int stampSeen) {
        if (phase == Phase.ROLLING && stamp == stampSeen) resolve();
    }

    private void resolve() {
        for (String id : contenders) rolls.computeIfAbsent(id, k -> dice.get());
        List<String> winners = mode.winners(rolls, bounty);
        boolean tie = winners.size() > 1;

        List<RollView> shown = new ArrayList<>();
        rolls.forEach((id, r) -> shown.add(new RollView(id, players.get(id).name, r, Mode.hits(r, bounty))));
        long spin = spinMillis(rolls.values());
        lastRound = new RoundView(round, suddenDeath, List.copyOf(shown), winners, tie,
                mode.revealOrder(rolls, bounty), spin, FLIP_MILLIS);

        if (tie) {
            tiebreak = winners;   // an exact tie: the tied players roll again for the round
        } else {
            players.get(winners.get(0)).wins++;
            decideWhatsNext();
        }
        phase = Phase.REVEAL;
        nextAt = clock.getAsLong() + revealMillis(spin, rolls.size() - winners.size(),
                tie ? null : rolls.get(winners.get(0)));
        stamp++;
    }

    /**
     * After a round is won: the match is over once nobody can catch the leader in the rounds
     * left. If the last round ends with the leaders level, they settle it in a sudden death.
     */
    private void decideWhatsNext() {
        List<Player> byWins = new ArrayList<>(players.values());
        byWins.sort(Comparator.comparingInt((Player p) -> p.wins).reversed());
        int top = byWins.get(0).wins;
        int second = byWins.get(1).wins;
        int roundsLeft = bestOf - round;
        if (top > second + roundsLeft) {
            matchOver = true;
        } else if (roundsLeft <= 0) {
            tiebreak = byWins.stream().filter(p -> p.wins == top).map(p -> p.id).toList();
        }
    }

    /**
     * How long the reels spin: longer when the round holds a rare roll, good or bad. It
     * depends only on the rarest roll, so a long spin says something rare is coming, not whose.
     */
    static long spinMillis(java.util.Collection<RollResponse> rolls) {
        return rolls.stream().mapToLong(r -> switch (r.tier()) {
            case "Mythic" -> 9_000;
            case "Primordial" -> 8_000;
            case "Titanic" -> 7_500;
            case "Legendary", "Oblivion" -> 7_000;
            case "Exalted", "Forsaken" -> 6_500;
            case "Relic", "Abyssal" -> 6_000;
            case "Celestial" -> 5_200;
            case "Ethereal" -> 4_900;
            case "Arcane", "Cursed" -> 4_600;
            case "Enchanted", "Haunted" -> 4_300;
            case "Fabled", "Doomed" -> 4_000;
            case "Storied" -> 3_750;
            case "Heroic" -> 3_500;
            case "Epic" -> 3_000;
            case "Majestic" -> 2_700;
            default -> SPIN_MILLIS;
        }).max().orElse(SPIN_MILLIS);
    }

    /** Time for the winner's tier effect once their card opens (a tie gets its notice instead). */
    static long effectMillis(RollResponse winner) {
        if (winner == null) return TIE_MILLIS;
        return switch (winner.tier()) {
            case "Mythic" -> 9_500;
            case "Primordial", "Titanic" -> 8_000;
            case "Legendary", "Oblivion" -> 6_500;
            case "Exalted", "Relic", "Celestial", "Ethereal", "Abyssal", "Forsaken" -> 5_500;
            case "Arcane", "Enchanted", "Fabled", "Cursed", "Haunted" -> 4_500;
            case "Storied", "Heroic", "Epic", "Doomed" -> 4_000;
            default -> 3_000;
        };
    }

    /**
     * How long the whole reveal lasts: the spin, then one flip per losing card, then the
     * winners open together and their effect plays.
     */
    static long revealMillis(long spin, int losers, RollResponse winner) {
        return spin + SETTLE_MILLIS + losers * FLIP_MILLIS + effectMillis(winner);
    }

    /** The reveal is over: start the next round, a sudden death, or end the match. */
    public synchronized void advance(int stampSeen) {
        if (phase != Phase.REVEAL || stamp != stampSeen) return;
        if (matchOver || (tiebreak != null && tiebreak.isEmpty() && round >= bestOf)) {
            finishMatch(null);   // (the second case: everyone in the final sudden death left)
        } else if (tiebreak != null && !tiebreak.isEmpty()) {
            startRolling(new LinkedHashSet<>(tiebreak), true);
        } else {
            round++;
            startRolling(players.keySet(), false);
        }
    }

    private void finishMatch(String forfeitBy) {
        List<Player> byWins = new ArrayList<>(players.values());
        byWins.sort(Comparator.comparingInt((Player p) -> p.wins).reversed());
        String winner = null;
        if (!byWins.isEmpty()) {
            Player champion = byWins.get(0);
            champion.matchesWon++;
            winner = champion.name;
        }
        lastMatch = new MatchView(byWins.stream().map(p -> new Standing(p.name, p.wins)).toList(), winner, forfeitBy);
        phase = Phase.LOBBY;
        suddenDeath = false;
        contenders.clear();
        rolls.clear();
        bounty = null;
        deadline = 0;
        nextAt = 0;
        matchOver = false;
        tiebreak = null;
        stamp++;
    }

    // ---------- Reading the room ----------

    public String code() {
        return code;
    }

    public synchronized Phase phase() {
        return phase;
    }

    public synchronized int stamp() {
        return stamp;
    }

    public synchronized long deadline() {
        return deadline;
    }

    public synchronized long nextAt() {
        return nextAt;
    }

    public synchronized String nameOf(String id) {
        Player p = players.get(id);
        return p == null ? null : p.name;
    }

    /** A copy of everything the players should see. Secret rolls stay secret until the reveal. */
    public synchronized RoomView view() {
        List<PlayerView> list = players.values().stream()
                .map(p -> new PlayerView(p.id, p.name, p.wins, p.matchesWon,
                        contenders.contains(p.id), rolls.containsKey(p.id)))
                .toList();
        return new RoomView(code, hostId, phase, mode, mode.label(), mode.rules(), bestOf, round, suddenDeath,
                deadline, nextAt, bounty, list, lastRound, lastMatch);
    }
}
