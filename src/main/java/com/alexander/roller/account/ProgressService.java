package com.alexander.roller.account;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.alexander.roller.api.RollController.CategoryView;
import com.alexander.roller.api.RollController.RollResponse;
import com.alexander.roller.api.RollViews;
import com.alexander.roller.rarity.Tier;
import com.alexander.roller.roll.Roll;

/**
 * A player's progress, kept in the database: every roll they make (solo and PvP), the
 * categories they have found, and everything worked out from those: history, records, Hall of
 * Fame, rare numbers and lifetime totals. Rolls are never deleted: a reset only moves the
 * moment the player's own tabs count from.
 *
 * <p>{@link #progress} answers in the same shapes the page used to keep in localStorage, so the
 * page can show it exactly as before.
 */
@Service
public class ProgressService {

    /** How many recent rolls the History tab shows. */
    public static final int HISTORY_SIZE = 100;
    /** How many rolls the Hall of Fame holds: the best Epic-or-better rolls. */
    public static final int FAME_SIZE = 50;

    /** Hall of Fame tiers: Epic and up (bad tiers never count). */
    static final Set<String> FAME_TIERS = labels(t -> !t.isBad() && t.ordinal() >= Tier.EPIC.ordinal());
    /** Rare-number tiers: Relic and up, so few numbers that each one is collected by name. */
    static final Set<String> RARE_TIERS = labels(t -> !t.isBad() && t.ordinal() >= Tier.RELIC.ordinal());

    // ---------- What the page receives (the same shapes it used to keep in localStorage) ----------

    /**
     * One saved roll. {@code at} is milliseconds since 1970, like JavaScript's Date.now().
     * {@code ids} are its categories, rarest first; {@code near} its near misses, each as
     * [category id, position, digit, display, tier, bad, points, oneIn, bottomOneIn].
     */
    public record SavedRollView(long at, String display, String tier, boolean bad, double oneIn, double bottomOneIn,
                                double points, List<String> ids, List<List<Object>> near, boolean pvp) {}

    /** Lifetime totals: how many rolls, their points in hundredths, and how many landed in each tier. */
    public record Totals(long rolls, long hundredths, Map<String, Long> tiers) {}

    /**
     * closest is the roll whose rarest near miss is the rarest (or null); nearMissesWeek is how
     * many near misses the player's rolls listed in the last 7 days.
     */
    public record Records(List<SavedRollView> rolls, SavedRollView best, SavedRollView worst,
                          List<SavedRollView> fame, Totals totals, SavedRollView closest, long nearMissesWeek) {}

    /** A found category: the first number that found it, how many rolls since, and the day (UTC). */
    public record Found(String first, long count, String date) {}

    /** A rare number: its tier, when it was first rolled and whether that was in PvP. */
    public record RareNumber(String tier, long at, boolean pvp) {}

    public record Progress(Map<String, Found> collection, Records records, Map<String, RareNumber> rareNumbers) {}

    private final PlayerRepository players;
    private final SavedRollRepository rolls;
    private final CollectedCategoryRepository collected;
    private final RollViews views;
    private final TransactionTemplate transaction;
    private final Clock clock;
    /**
     * Recently described numbers. A number's categories, near misses and score never change
     * while the server runs (new rules need a restart), so each is worked out once. A
     * LinkedHashMap in access order with removeEldestEntry forgets the least recently used.
     */
    private final Map<Long, RollResponse> describedCache = java.util.Collections.synchronizedMap(
            new LinkedHashMap<>(1024, 0.75f, true) {
                @Override
                protected boolean removeEldestEntry(Map.Entry<Long, RollResponse> eldest) {
                    return size() > DESCRIBED_CACHE_SIZE;
                }
            });
    static final int DESCRIBED_CACHE_SIZE = 20_000;
    /** One lock per player, so two tabs rolling at once can't both add the same new category. */
    private final Map<Long, Object> locks = new ConcurrentHashMap<>();

    @Autowired
    public ProgressService(PlayerRepository players, SavedRollRepository rolls, CollectedCategoryRepository collected,
                           RollViews views, PlatformTransactionManager transactions) {
        this(players, rolls, collected, views, transactions, Clock.systemUTC());
    }

    ProgressService(PlayerRepository players, SavedRollRepository rolls, CollectedCategoryRepository collected,
                    RollViews views, PlatformTransactionManager transactions, Clock clock) {
        this.players = players;
        this.rolls = rolls;
        this.collected = collected;
        this.views = views;
        this.transaction = new TransactionTemplate(transactions);
        this.clock = clock;
    }

    // ---------- Saving ----------

    /**
     * Saves a roll the server just made for this player, and adds its categories to their
     * collection. Called for every solo roll and every kept PvP roll.
     */
    public void record(String username, RollResponse roll, boolean pvp) {
        Player player = player(username);
        // The lock is held until the transaction has committed, so the next roll of the same
        // player sees this one's new categories.
        synchronized (locks.computeIfAbsent(player.getId(), id -> new Object())) {
            transaction.executeWithoutResult(status -> {
                Instant now = clock.instant();
                // Near misses come rarest first, so the first one is the closest call.
                Double closest = roll.nearMisses().isEmpty() ? null : roll.nearMisses().get(0).category().oneIn();
                rolls.save(new SavedRoll(player, roll.hundredths(), Math.round(roll.points() * 100), roll.tier(), pvp, now,
                        closest, roll.nearMisses().size()));
                describedCache.put(roll.hundredths(), roll);   // it will be in their history next load
                List<String> ids = roll.matches().stream().map(CategoryView::id).toList();
                Map<String, CollectedCategory> have = collected.findByPlayerAndCategoryIdIn(player, ids).stream()
                        .collect(Collectors.toMap(CollectedCategory::getCategoryId, Function.identity()));
                for (String id : ids) {
                    CollectedCategory found = have.get(id);
                    if (found != null) found.foundAgain();
                    else collected.save(new CollectedCategory(player, id, roll.hundredths(), now));
                }
            });
        }
    }

    // ---------- Reading ----------

    /** Everything the page shows about this player's progress. */
    public Progress progress(String username) {
        Player player = player(username);
        return transaction.execute(status -> {
            // The same roll often appears twice (in the history and as the best), so each is
            // described once. Describing works the roll out again with today's categories.
            Map<Long, SavedRollView> described = new LinkedHashMap<>();
            Function<SavedRoll, SavedRollView> view = r -> described.computeIfAbsent(r.getId(), id -> view(r));

            // History, records, Hall of Fame and totals: rolls since their last history reset.
            Instant since = player.historySince();
            List<SavedRollView> history = rolls.findByPlayerAndRolledAtAfterOrderByRolledAtDescIdDesc(
                    player, since, PageRequest.of(0, HISTORY_SIZE)).stream().map(view).toList();
            SavedRollView best = rolls.findFirstByPlayerAndRolledAtAfterOrderByPointsHundredthsDescRolledAtAscIdAsc(player, since)
                    .map(view).orElse(null);
            SavedRollView worst = rolls.findFirstByPlayerAndRolledAtAfterOrderByPointsHundredthsAscRolledAtAscIdAsc(player, since)
                    .map(view).orElse(null);
            SavedRollView closest = rolls
                    .findFirstByPlayerAndRolledAtAfterAndClosestOneInNotNullOrderByClosestOneInDescRolledAtAscIdAsc(player, since)
                    .map(view).orElse(null);
            // The last 7 days, but never from before their last history reset.
            Instant weekAgo = clock.instant().minus(java.time.Duration.ofDays(7));
            long nearMissesWeek = rolls.nearMissCount(player, weekAgo.isAfter(since) ? weekAgo : since);
            List<SavedRollView> fame = rolls.findByPlayerAndTierInAndRolledAtAfterOrderByPointsHundredthsDescRolledAtAscIdAsc(
                    player, FAME_TIERS, since, PageRequest.of(0, FAME_SIZE)).stream().map(view).toList();

            Map<String, Long> tiers = new TreeMap<>();
            for (var count : rolls.tierCounts(player, since)) tiers.put(count.tier(), count.rolls());
            Totals totals = new Totals(rolls.countByPlayerAndRolledAtAfter(player, since), rolls.totalPoints(player, since), tiers);

            Map<String, Found> collection = new TreeMap<>();
            for (CollectedCategory c : collected.findByPlayer(player)) {
                collection.put(c.getCategoryId(), new Found(new Roll(c.getFirstHundredths()).display(), c.getTimes(),
                        c.getFirstAt().atZone(ZoneOffset.UTC).toLocalDate().toString()));
            }

            // Each rare number once, from the first time it was rolled since their last collection reset.
            Map<String, RareNumber> rare = new LinkedHashMap<>();
            for (SavedRoll r : rolls.findByPlayerAndTierInAndRolledAtAfterOrderByRolledAtAscIdAsc(
                    player, RARE_TIERS, player.collectionSince())) {
                rare.putIfAbsent(new Roll(r.getHundredths()).display(),
                        new RareNumber(r.getTier(), r.getRolledAt().toEpochMilli(), r.isPvp()));
            }
            return new Progress(collection, new Records(history, best, worst, fame, totals, closest, nearMissesWeek), rare);
        });
    }

    // ---------- Resets ----------
    // A reset only changes what the player's own tabs show. Every roll stays saved.

    /** History, records, Hall of Fame and lifetime totals start over from now. */
    public void resetHistory(String username) {
        Player player = player(username);
        synchronized (locks.computeIfAbsent(player.getId(), id -> new Object())) {
            transaction.executeWithoutResult(status -> {
                player.resetHistory(clock.instant());
                players.save(player);
            });
        }
    }

    /** The collection is forgotten and rare numbers count from now. */
    public void resetCollection(String username) {
        Player player = player(username);
        synchronized (locks.computeIfAbsent(player.getId(), id -> new Object())) {
            transaction.executeWithoutResult(status -> {
                collected.deleteByPlayer(player);
                player.resetCollection(clock.instant());
                players.save(player);
            });
        }
    }

    /** A saved roll as the page shows it: worked out again, so its categories are today's. */
    private SavedRollView view(SavedRoll saved) {
        RollResponse r = describedCache.get(saved.getHundredths());
        if (r == null) {
            r = views.describe(new Roll(saved.getHundredths()));
            describedCache.put(saved.getHundredths(), r);
        }
        List<List<Object>> near = new ArrayList<>();
        for (var n : r.nearMisses()) {
            near.add(List.of(n.category().id(), n.position(), n.digit(), n.display(), n.tier(), n.bad(),
                    n.points(), n.oneIn(), n.bottomOneIn()));
        }
        return new SavedRollView(saved.getRolledAt().toEpochMilli(), r.display(), r.tier(), r.bad(), r.oneIn(),
                r.bottomOneIn(), r.points(), r.matches().stream().map(CategoryView::id).toList(), near, saved.isPvp());
    }

    private Player player(String username) {
        return players.findByUsernameKey(Player.keyOf(username))
                .orElseThrow(() -> new IllegalStateException("No account called " + username));
    }

    private static Set<String> labels(java.util.function.Predicate<Tier> which) {
        return Arrays.stream(Tier.values()).filter(which).map(Tier::label).collect(Collectors.toUnmodifiableSet());
    }
}
