package com.alexander.roller.pvp;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.BiConsumer;
import java.util.function.LongSupplier;
import java.util.function.Supplier;
import java.util.random.RandomGenerator;

import com.alexander.roller.api.RollController.CategoryView;
import com.alexander.roller.api.RollController.RollResponse;
import com.alexander.roller.rarity.Tier;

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
    public static final long GAMBLE_MILLIS = 25_000;   // Double or Nothing: time to roll, look and decide
    public static final List<Integer> LENGTHS = List.of(1, 3, 5, 7);
    static final long SPIN_MILLIS = 2_400;     // the shortest spin
    static final long SETTLE_MILLIS = 450;     // the last digit's bounce
    static final long FLIP_MILLIS = 1_000;     // between one card opening and the next
    static final long EFFECT_BUFFER_MILLIS = 1_000;   // after the effect, before the next round
    static final long TIE_MILLIS = 3_000;      // time to read "exact tie" before the sudden death
    static final int NAME_LENGTH = 20;   // as long as a username

    public enum Phase { LOBBY, ROLLING, REVEAL }

    // ---------- What the browsers receive (a snapshot of the room) ----------

    /**
     * One player. In Double or Nothing, deciding means they have seen their first roll and not
     * yet kept it or rerolled; out means knocked out of a Last One Standing match.
     */
    public record PlayerView(String id, String name, int wins, int matchesWon, boolean contender, boolean rolled,
                             boolean deciding, boolean out) {}

    /**
     * One player's roll in the last round. Names are copied in, so a player who left still shows.
     * discarded is the first roll they threw away in Double or Nothing, or null if they kept it.
     */
    public record RollView(String playerId, String name, RollResponse roll, boolean bountyHit, RollResponse discarded) {}

    /**
     * One finished round, plus how to reveal it: every card spins for spinMillis while its
     * digits lock in place by place, then the cards open one by one in revealOrder (the worst
     * first), flipMillis apart. The winners open last, together.
     */
    public record RoundView(int number, Mode mode, boolean suddenDeath, List<RollView> rolls, List<String> winnerIds,
                            boolean tie, List<String> revealOrder, long spinMillis, long flipMillis) {}

    public record Standing(String name, int wins) {}

    /** How the last match ended: standings best first, and who left if it ended by forfeit. */
    public record MatchView(List<Standing> standings, String winner, String forfeitBy) {}

    /**
     * The room. mode is the one the host picked; roundMode is the one this round plays, which
     * differs only in Wildcard. rollMillis is how long this round's rolling lasts.
     */
    public record RoomView(String code, String hostId, Phase phase, Mode mode, String modeLabel, String modeRules,
                           Mode roundMode, String roundModeLabel, String roundModeRules,
                           int bestOf, int round, boolean suddenDeath, long deadline, long rollMillis, long nextAt,
                           CategoryView bounty, List<PlayerView> players, RoundView lastRound, MatchView lastMatch) {}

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
    private Mode roundMode = Mode.CLASSIC;   // what this round plays: mode, or Wildcard's pick
    private int bestOf = 3;

    private Phase phase = Phase.LOBBY;
    private int round;
    private boolean suddenDeath;
    private final Set<String> contenders = new LinkedHashSet<>();   // who rolls this time
    private final Map<String, RollResponse> rolls = new LinkedHashMap<>();
    // Double or Nothing: first rolls waiting for keep-or-reroll (secret to everyone else), and
    // the first rolls thrown away, shown at the reveal.
    private final Map<String, RollResponse> firstRolls = new HashMap<>();
    private final Map<String, RollResponse> discarded = new HashMap<>();
    // Last One Standing: who is still in.
    private final Set<String> alive = new LinkedHashSet<>();
    private CategoryView bounty;
    private long deadline;   // when ROLLING ends (epoch milliseconds)
    private long rollMillis = ROLL_MILLIS;
    private long nextAt;     // when REVEAL ends
    private RoundView lastRound;
    private MatchView lastMatch;

    // What happens when the reveal ends.
    private boolean matchOver;
    private List<String> tiebreak;   // players in the coming sudden death, or null

    /** Counts every phase change, so a timer set for an old phase can tell it is out of date. */
    private int stamp;

    /** Told about each player's final roll of a round (the one that counts), to save it. */
    private BiConsumer<String, RollResponse> whenKept = (id, roll) -> {};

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

    /** Trims a nickname to something safe to show: one line, at most NAME_LENGTH characters. */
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
        firstRolls.remove(id);
        discarded.remove(id);
        alive.remove(id);
        if (mode == Mode.ELIMINATION && alive.size() <= 1) {
            finishMatch(gone.name);   // everyone they were up against is already out
            return;
        }
        if (tiebreak != null) {
            tiebreak = tiebreak.stream().filter(p -> !p.equals(id)).toList();
        }
        if (phase == Phase.ROLLING) {
            if (contenders.isEmpty()) {
                startRolling(field(), false);            // everyone in the sudden death left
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
        roundMode = newMode;
        bestOf = newBestOf;
    }

    public synchronized void start(String by) {
        requireHost(by);
        requireLobby();
        if (players.size() < mode.minPlayers()) {
            throw new IllegalStateException("You need at least " + mode.minPlayers() + " players for " + mode.label() + ".");
        }
        players.values().forEach(p -> p.wins = 0);
        alive.clear();
        if (mode == Mode.ELIMINATION) alive.addAll(players.keySet());
        round = 1;
        lastRound = null;
        lastMatch = null;
        roundMode = null;
        startRolling(field(), false);
    }

    /** Who plays a normal round: everyone, or in Last One Standing everyone not yet knocked out. */
    private Set<String> field() {
        return mode == Mode.ELIMINATION ? new LinkedHashSet<>(alive) : new LinkedHashSet<>(players.keySet());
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
        firstRolls.clear();
        discarded.clear();
        // A sudden death replays the same round, so it keeps the round's mode and bounty.
        if (!sudden) roundMode = mode == Mode.WILDCARD ? pickWild() : mode;
        if (roundMode == Mode.BOUNTY && !sudden) bounty = pickBounty();
        if (roundMode != Mode.BOUNTY) bounty = null;
        rollMillis = roundMode == Mode.GAMBLE ? GAMBLE_MILLIS : ROLL_MILLIS;
        deadline = clock.getAsLong() + rollMillis;
        nextAt = 0;
        matchOver = false;
        tiebreak = null;
        stamp++;
    }

    /** A Wildcard round's mode: any of Mode.WILD, but never the same as the round before. */
    private Mode pickWild() {
        Mode pick;
        do {
            pick = Mode.WILD.get(random.nextInt(Mode.WILD.size()));
        } while (pick == roundMode);
        return pick;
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

    /** Who to tell about each final roll: the player's id and the roll. RoomService sets it. */
    public synchronized void whenKept(BiConsumer<String, RollResponse> listener) {
        this.whenKept = listener;
    }

    /** A roll becomes this player's final roll of the round. */
    private void keep(String id, RollResponse roll) {
        rolls.put(id, roll);
        whenKept.accept(id, roll);
    }

    /** A player presses Roll. The server makes the roll, and keeps it secret until everyone has rolled. */
    public synchronized void roll(String id) {
        if (phase != Phase.ROLLING) throw new IllegalStateException("Wait for the next round.");
        if (!contenders.contains(id)) throw new IllegalStateException("You sit this sudden death out.");
        if (rolls.containsKey(id) || firstRolls.containsKey(id)) return;   // a double click changes nothing
        if (roundMode == Mode.GAMBLE) {
            firstRolls.put(id, dice.get());   // only this player sees it, until they keep it or reroll
            return;
        }
        keep(id, dice.get());
        if (rolls.keySet().containsAll(contenders)) resolve();
    }

    /**
     * Double or Nothing: keep the first roll, or throw it away and roll once more. The second
     * roll is final, better or worse.
     */
    public synchronized void decide(String id, boolean reroll) {
        if (phase != Phase.ROLLING) throw new IllegalStateException("Wait for the next round.");
        RollResponse first = firstRolls.remove(id);
        if (first == null) throw new IllegalStateException("Roll first, then decide.");
        if (reroll) {
            discarded.put(id, first);   // a thrown-away first roll is never saved
            keep(id, dice.get());
        } else {
            keep(id, first);
        }
        if (rolls.keySet().containsAll(contenders)) resolve();
    }

    /** Double or Nothing: the first roll this player is deciding on, or null. Only they may see it. */
    public synchronized RollResponse pendingRoll(String id) {
        return firstRolls.get(id);
    }

    /** The roll timer ran out: roll for anyone who hasn't. Ignored if the round already moved on. */
    public synchronized void timeUp(int stampSeen) {
        if (phase == Phase.ROLLING && stamp == stampSeen) resolve();
    }

    private void resolve() {
        // Time's up: anyone still deciding keeps their first roll; anyone who never pressed Roll gets one.
        firstRolls.forEach((id, first) -> { if (!rolls.containsKey(id)) keep(id, first); });
        firstRolls.clear();
        for (String id : contenders) if (!rolls.containsKey(id)) keep(id, dice.get());
        List<String> winners = roundMode.winners(rolls, bounty);
        boolean tie = winners.size() > 1;

        // The cards in seating order (joining order), however the rolls came in.
        List<RollView> shown = new ArrayList<>();
        for (String id : players.keySet()) {
            RollResponse r = rolls.get(id);
            if (r != null) shown.add(new RollView(id, players.get(id).name, r, Mode.hits(r, bounty), discarded.get(id)));
        }
        long spin = spinMillis(rolls.values());
        lastRound = new RoundView(round, roundMode, suddenDeath, List.copyOf(shown), winners, tie,
                roundMode.revealOrder(rolls, bounty), spin, FLIP_MILLIS);

        if (tie) {
            tiebreak = winners;   // an exact tie: the tied players roll again for the round
        } else if (mode == Mode.ELIMINATION) {
            knockOut(winners.get(0));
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
     * Last One Standing: a player is out. Everyone still in has outlasted them, which is what
     * their wins count, so the final standings rank players by how long they lasted.
     */
    private void knockOut(String id) {
        alive.remove(id);
        for (String in : alive) players.get(in).wins++;
        if (alive.size() <= 1) matchOver = true;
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
            case "Zenith" -> 10_500;
            case "Infinite" -> 10_000;
            case "Transcendent" -> 9_500;
            case "Mythic" -> 9_000;
            case "Immortal", "Blighted" -> 8_500;
            case "Primordial" -> 8_000;
            case "Titanic" -> 7_500;
            case "Oblivion" -> 9_000;
            case "Damned" -> 7_800;
            case "Plagued" -> 7_400;
            case "Legendary", "Wretched" -> 7_000;
            case "Shattered" -> 6_800;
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

    /** Time for the winner's tier effect once their card opens (a tie gets its notice instead):
        the effect's own length plus a second to take it in, and never less than 3 seconds. */
    static long effectMillis(RollResponse winner) {
        if (winner == null) return TIE_MILLIS;
        for (Tier t : Tier.values()) {
            if (t.label().equals(winner.tier())) return Math.max(TIE_MILLIS, t.effectMillis() + EFFECT_BUFFER_MILLIS);
        }
        return TIE_MILLIS;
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
        // In Last One Standing a sudden death needs two players left in it: if the others in it
        // left, whoever remains has outlasted them and plays on.
        if (mode == Mode.ELIMINATION && tiebreak != null && tiebreak.size() < 2) tiebreak = null;
        if (matchOver || (mode != Mode.ELIMINATION && tiebreak != null && tiebreak.isEmpty() && round >= bestOf)) {
            finishMatch(null);   // (the second case: everyone in the final sudden death left)
        } else if (tiebreak != null && !tiebreak.isEmpty()) {
            startRolling(new LinkedHashSet<>(tiebreak), true);
        } else {
            round++;
            startRolling(field(), false);
        }
    }

    private void finishMatch(String forfeitBy) {
        List<Player> byWins = new ArrayList<>(players.values());
        // Last One Standing: whoever is still in comes first, then by how long the others lasted.
        byWins.sort(Comparator.comparing((Player p) -> !alive.contains(p.id))
                .thenComparing(Comparator.comparingInt((Player p) -> p.wins).reversed()));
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
        firstRolls.clear();
        discarded.clear();
        alive.clear();
        roundMode = mode;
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
                        contenders.contains(p.id), rolls.containsKey(p.id), firstRolls.containsKey(p.id),
                        mode == Mode.ELIMINATION && phase != Phase.LOBBY && !alive.contains(p.id)))
                .toList();
        Mode shown = roundMode == null ? mode : roundMode;
        return new RoomView(code, hostId, phase, mode, mode.label(), mode.rules(), shown, shown.label(), shown.rules(),
                bestOf, round, suddenDeath, deadline, rollMillis, nextAt, bounty, list, lastRound, lastMatch);
    }
}
