package com.alexander.roller.account;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

/**
 * Reads and saves rolls. Most queries are built from the method's name; the ones with
 * {@code @Query} are written in JPQL, which looks like SQL but names Java classes and fields
 * (SavedRoll, pointsHundredths) instead of tables and columns.
 */
public interface SavedRollRepository extends JpaRepository<SavedRoll, Long> {

    /** How many rolls landed in one tier. */
    record TierCount(String tier, long rolls) {}

    // A player's own tabs only count rolls after their last reset ("after"), so most of these
    // take that moment. Pass Instant.EPOCH for every roll.

    /** A player's rolls, newest first, a page at a time (Pageable says how many). */
    List<SavedRoll> findByPlayerAndRolledAtAfterOrderByRolledAtDescIdDesc(Player player, Instant after, Pageable page);

    /** Every roll of a player, oldest first. */
    List<SavedRoll> findByPlayerOrderByRolledAtAscIdAsc(Player player);

    long countByPlayer(Player player);

    long countByPlayerAndRolledAtAfter(Player player, Instant after);

    @Query("select coalesce(sum(r.pointsHundredths), 0) from SavedRoll r where r.player = :player and r.rolledAt > :after")
    long totalPoints(Player player, Instant after);

    @Query("""
            select new com.alexander.roller.account.SavedRollRepository$TierCount(r.tier, count(r))
            from SavedRoll r where r.player = :player and r.rolledAt > :after group by r.tier""")
    List<TierCount> tierCounts(Player player, Instant after);

    /** Best roll: most points; on a tie, the older one keeps the record. */
    Optional<SavedRoll> findFirstByPlayerAndRolledAtAfterOrderByPointsHundredthsDescRolledAtAscIdAsc(Player player, Instant after);

    /** Worst roll: fewest points; on a tie, the older one. */
    Optional<SavedRoll> findFirstByPlayerAndRolledAtAfterOrderByPointsHundredthsAscRolledAtAscIdAsc(Player player, Instant after);

    /**
     * Closest call: the roll whose rarest near miss is the rarest; on a tie, the older one.
     * "NotNull" skips rolls with no near miss (the database would otherwise put them first).
     */
    Optional<SavedRoll> findFirstByPlayerAndRolledAtAfterAndClosestOneInNotNullOrderByClosestOneInDescRolledAtAscIdAsc(
            Player player, Instant after);

    /** How many near misses a player's rolls listed since a moment. */
    @Query("select coalesce(sum(r.nearMisses), 0) from SavedRoll r where r.player = :player and r.rolledAt > :after")
    long nearMissCount(Player player, Instant after);

    /** A player's rolls in these tiers, most points first (the Hall of Fame). */
    List<SavedRoll> findByPlayerAndTierInAndRolledAtAfterOrderByPointsHundredthsDescRolledAtAscIdAsc(
            Player player, Collection<String> tiers, Instant after, Pageable page);

    /** A player's rolls in these tiers, oldest first (rare numbers). */
    List<SavedRoll> findByPlayerAndTierInAndRolledAtAfterOrderByRolledAtAscIdAsc(
            Player player, Collection<String> tiers, Instant after);

    /** Every different number anyone has rolled, for scoring them again. */
    @Query("select distinct r.hundredths from SavedRoll r")
    List<Long> distinctNumbers();

    /** Gives every saved copy of one number its new score. */
    @Modifying
    @Query("""
            update SavedRoll r set r.pointsHundredths = :points, r.tier = :tier, r.closestOneIn = :closestOneIn,
            r.nearMisses = :nearMisses where r.hundredths = :hundredths""")
    int rescore(long hundredths, long points, String tier, Double closestOneIn, int nearMisses);
}
