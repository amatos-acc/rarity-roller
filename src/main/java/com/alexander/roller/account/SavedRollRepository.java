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

    /** A player's rolls in these tiers, most points first (the Hall of Fame). */
    List<SavedRoll> findByPlayerAndTierInAndRolledAtAfterOrderByPointsHundredthsDescRolledAtAscIdAsc(
            Player player, Collection<String> tiers, Instant after, Pageable page);

    /** A player's rolls in these tiers, oldest first (rare numbers). */
    List<SavedRoll> findByPlayerAndTierInAndRolledAtAfterOrderByRolledAtAscIdAsc(
            Player player, Collection<String> tiers, Instant after);

    /** Everyone's rolls, highest score first: the start of the global leaderboard. */
    List<SavedRoll> findAllByOrderByPointsHundredthsDescRolledAtAsc(Pageable page);

    // ---------- The global leaderboard ----------

    /**
     * Everyone's best rolls since a moment, most points first (on a tie, the older roll ranks
     * higher). "join fetch" loads each roll's player in the same query, instead of one more
     * query per row just to show the name.
     */
    @Query("""
            select r from SavedRoll r join fetch r.player
            where r.rolledAt >= :since
            order by r.pointsHundredths desc, r.rolledAt asc, r.id asc""")
    List<SavedRoll> bestSince(Instant since, Pageable page);

    long countByRolledAtGreaterThanEqual(Instant since);

    /** One player's best roll since a moment, ordered the same way as the board. */
    Optional<SavedRoll> findFirstByPlayerAndRolledAtGreaterThanEqualOrderByPointsHundredthsDescRolledAtAscIdAsc(
            Player player, Instant since);

    /** How many rolls since a moment rank above this one: its place on the board, minus one. */
    @Query("""
            select count(r) from SavedRoll r
            where r.rolledAt >= :since
              and (r.pointsHundredths > :points
                   or (r.pointsHundredths = :points
                       and (r.rolledAt < :at or (r.rolledAt = :at and r.id < :id))))""")
    long countAbove(Instant since, long points, Instant at, long id);

    /** Every roll in these tiers since a moment, oldest first, with its player (rare finds). */
    @Query("""
            select r from SavedRoll r join fetch r.player
            where r.tier in :tiers and r.rolledAt >= :since
            order by r.rolledAt asc, r.id asc""")
    List<SavedRoll> inTiersSince(Collection<String> tiers, Instant since);

    /** Every different number anyone has rolled, for scoring them again. */
    @Query("select distinct r.hundredths from SavedRoll r")
    List<Long> distinctNumbers();

    /** Gives every saved copy of one number its new score. */
    @Modifying
    @Query("update SavedRoll r set r.pointsHundredths = :points, r.tier = :tier where r.hundredths = :hundredths")
    int rescore(long hundredths, long points, String tier);
}
