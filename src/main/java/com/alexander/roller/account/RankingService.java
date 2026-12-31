package com.alexander.roller.account;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.alexander.roller.rarity.Tier;
import com.alexander.roller.roll.Roll;

/**
 * The global leaderboard: three boards, each for three time windows, plus where the asking
 * player stands ("your place") even when they are outside the top 100.
 *
 * <ul>
 *   <li><b>Best rolls</b>: the highest-scoring single rolls by anyone.</li>
 *   <li><b>Top collectors</b>: different categories found in the window. For all time that
 *       is the whole collection; for this week or today, every category any of their rolls
 *       matched in it counts, found before or not.</li>
 *   <li><b>Rare finds</b>: rolls of Relic and up in the window. Each roll counts, so two Relics
 *       are two finds; a tie goes to the rarer best find, then to whoever got there first.</li>
 * </ul>
 * Points and tiers come from the saved rolls, which the Rescorer keeps up to date.
 */
@Service
public class RankingService {

    public static final int TOP = 100;

    public enum Board { ROLLS, COLLECTORS, RARE }

    /** All time, this week (from Monday 00:00) or today (from 00:00), in the leaderboard's time zone. */
    public enum Window { ALL, WEEK, TODAY }

    /** One row of the Best rolls board. */
    public record RollEntry(int rank, String username, String display, String tier, boolean bad, double points,
                            long at, boolean pvp, boolean mine) {}

    /** One row of a player board. bestTier is the rarest find (Rare finds only). */
    public record PlayerEntry(int rank, String username, long found, String bestTier, boolean mine) {}

    /**
     * A board: the top entries, how many placed in all, and "you": the asking player's own
     * entry with its rank, or null if they haven't placed in this window yet.
     * since is when the window began (milliseconds since 1970; 0 for all time).
     */
    public record Ranking<T>(String board, String window, long since, long placed, List<T> entries, T you) {}

    private final SavedRollRepository rolls;
    private final CollectedCategoryRepository collected;
    private final FoundCategoryDayRepository days;
    private final PlayerRepository players;
    private final ZoneId zone;
    private final Clock clock;

    @Autowired
    public RankingService(SavedRollRepository rolls, CollectedCategoryRepository collected,
                          FoundCategoryDayRepository days, PlayerRepository players, GameZone zone) {
        this(rolls, collected, days, players, zone.zone(), Clock.systemUTC());
    }

    RankingService(SavedRollRepository rolls, CollectedCategoryRepository collected,
                   FoundCategoryDayRepository days, PlayerRepository players, ZoneId zone, Clock clock) {
        this.rolls = rolls;
        this.collected = collected;
        this.days = days;
        this.players = players;
        this.zone = zone;
        this.clock = clock;
    }

    /** When a window began. */
    Instant since(Window window) {
        return window == Window.ALL ? Instant.EPOCH : firstDay(window).atStartOfDay(zone).toInstant();
    }

    /** The first day of a window that isn't all time: today, or this week's Monday. */
    private LocalDate firstDay(Window window) {
        LocalDate today = LocalDate.now(clock.withZone(zone));
        return window == Window.TODAY ? today : today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    }

    @Transactional(readOnly = true)
    public Ranking<?> ranking(Board board, Window window, String username) {
        Instant since = since(window);
        String me = Player.keyOf(username);
        return switch (board) {
            case ROLLS -> bestRolls(window, since, me);
            case COLLECTORS -> collectors(window, since, me);
            case RARE -> rareFinds(window, since, me);
        };
    }

    // ---------- Best rolls ----------

    private Ranking<RollEntry> bestRolls(Window window, Instant since, String me) {
        List<RollEntry> entries = new ArrayList<>();
        for (SavedRoll r : rolls.bestSince(since, PageRequest.of(0, TOP))) {
            entries.add(entry(r, entries.size() + 1, me));
        }
        // Your place: your best roll in the window, ranked among everyone's.
        RollEntry you = players.findByUsernameKey(me)
                .flatMap(p -> rolls.findFirstByPlayerAndRolledAtGreaterThanEqualOrderByPointsHundredthsDescRolledAtAscIdAsc(p, since))
                .map(r -> entry(r, 1 + (int) rolls.countAbove(since, r.getPointsHundredths(), r.getRolledAt(), r.getId()), me))
                .orElse(null);
        return new Ranking<>("rolls", name(window), since.toEpochMilli(), rolls.countByRolledAtGreaterThanEqual(since), entries, you);
    }

    private static RollEntry entry(SavedRoll r, int rank, String me) {
        Tier tier = tier(r.getTier());
        return new RollEntry(rank, r.getPlayer().getUsername(), new Roll(r.getHundredths()).display(), r.getTier(),
                tier != null && tier.isBad(), r.getPointsHundredths() / 100.0, r.getRolledAt().toEpochMilli(), r.isPvp(),
                r.getPlayer().getUsernameKey().equals(me));
    }

    // ---------- Top collectors ----------

    private Ranking<PlayerEntry> collectors(Window window, Instant since, String me) {
        List<CollectedCategoryRepository.FoundCount> counts = new ArrayList<>(
                window == Window.ALL ? collected.foundSince(since) : foundInWindow(window));
        // Most finds first; on a tie, whoever reached that many first.
        counts.sort(Comparator.comparingLong(CollectedCategoryRepository.FoundCount::found).reversed()
                .thenComparing(CollectedCategoryRepository.FoundCount::reachedAt)
                .thenComparing(CollectedCategoryRepository.FoundCount::username));
        List<PlayerEntry> all = new ArrayList<>();
        for (var c : counts) {
            all.add(new PlayerEntry(all.size() + 1, c.username(), c.found(), null, Player.keyOf(c.username()).equals(me)));
        }
        return players(all, "collectors", window, since);
    }

    /**
     * Each player's different categories found on the days of a window. A category found on
     * several days counts once, from its first time; reachedAt is when the last of them came.
     */
    private List<CollectedCategoryRepository.FoundCount> foundInWindow(Window window) {
        Map<String, Map<String, Instant>> byPlayer = new LinkedHashMap<>();   // name → category → first time
        for (var f : days.foundFrom(firstDay(window))) {
            byPlayer.computeIfAbsent(f.username(), k -> new LinkedHashMap<>())
                    .merge(f.categoryId(), f.firstAt(), (a, b) -> a.isBefore(b) ? a : b);
        }
        List<CollectedCategoryRepository.FoundCount> counts = new ArrayList<>();
        byPlayer.forEach((name, found) -> counts.add(new CollectedCategoryRepository.FoundCount(
                name, found.size(), found.values().stream().max(Comparator.naturalOrder()).orElseThrow())));
        return counts;
    }

    // ---------- Rare finds ----------

    private Ranking<PlayerEntry> rareFinds(Window window, Instant since, String me) {
        /** What one player has found: how many rare rolls, their rarest tier, and when the last came. */
        final class Finds {
            final String username;
            int rolls;
            Tier best;
            Instant reachedAt;
            Finds(String username) { this.username = username; }
        }
        Map<String, Finds> byPlayer = new LinkedHashMap<>();
        for (SavedRoll r : rolls.inTiersSince(ProgressService.RARE_TIERS, since)) {
            Finds f = byPlayer.computeIfAbsent(r.getPlayer().getUsername(), Finds::new);
            f.rolls++;   // every rare roll counts, the same number twice too
            Tier t = tier(r.getTier());
            if (f.best == null || (t != null && t.ordinal() > f.best.ordinal())) f.best = t;
            f.reachedAt = r.getRolledAt();
        }
        List<Finds> order = new ArrayList<>(byPlayer.values());
        order.sort(Comparator.<Finds>comparingInt(f -> f.rolls).reversed()
                .thenComparing(f -> -f.best.ordinal())
                .thenComparing(f -> f.reachedAt)
                .thenComparing(f -> f.username));
        List<PlayerEntry> all = new ArrayList<>();
        for (Finds f : order) {
            all.add(new PlayerEntry(all.size() + 1, f.username, f.rolls, f.best.label(),
                    Player.keyOf(f.username).equals(me)));
        }
        return players(all, "rare", window, since);
    }

    /** The top of a ranked list of players, with the asking player's own row as "you". */
    private static Ranking<PlayerEntry> players(List<PlayerEntry> all, String board, Window window, Instant since) {
        PlayerEntry you = all.stream().filter(PlayerEntry::mine).findFirst().orElse(null);
        return new Ranking<>(board, name(window), since.toEpochMilli(), all.size(),
                List.copyOf(all.subList(0, Math.min(TOP, all.size()))), you);
    }

    private static String name(Window window) {
        return window.name().toLowerCase(Locale.ROOT);
    }

    private static Tier tier(String label) {
        for (Tier t : Tier.values()) if (t.label().equals(label)) return t;
        return null;
    }
}
