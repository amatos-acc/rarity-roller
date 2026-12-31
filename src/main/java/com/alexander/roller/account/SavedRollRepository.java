package com.alexander.roller.account;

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

    /** A player's rolls, newest first, a page at a time (Pageable says how many). */
    List<SavedRoll> findByPlayerOrderByRolledAtDescIdDesc(Player player, Pageable page);

    /** Every roll of a player, oldest first. */
    List<SavedRoll> findByPlayerOrderByRolledAtAscIdAsc(Player player);

    long countByPlayer(Player player);

    @Query("select coalesce(sum(r.pointsHundredths), 0) from SavedRoll r where r.player = :player")
    long totalPoints(Player player);

    @Query("""
            select new com.alexander.roller.account.SavedRollRepository$TierCount(r.tier, count(r))
            from SavedRoll r where r.player = :player group by r.tier""")
    List<TierCount> tierCounts(Player player);

    /** Best roll: most points; on a tie, the older one keeps the record. */
    Optional<SavedRoll> findFirstByPlayerOrderByPointsHundredthsDescRolledAtAscIdAsc(Player player);

    /** Worst roll: fewest points; on a tie, the older one. */
    Optional<SavedRoll> findFirstByPlayerOrderByPointsHundredthsAscRolledAtAscIdAsc(Player player);

    /** A player's rolls in these tiers, most points first (the Hall of Fame). */
    List<SavedRoll> findByPlayerAndTierInOrderByPointsHundredthsDescRolledAtAscIdAsc(
            Player player, Collection<String> tiers, Pageable page);

    /** A player's rolls in these tiers, oldest first (rare numbers). */
    List<SavedRoll> findByPlayerAndTierInOrderByRolledAtAscIdAsc(Player player, Collection<String> tiers);

    /** Everyone's rolls, highest score first: the start of the global leaderboard. */
    List<SavedRoll> findAllByOrderByPointsHundredthsDescRolledAtAsc(Pageable page);

    /** Every different number anyone has rolled, for scoring them again. */
    @Query("select distinct r.hundredths from SavedRoll r")
    List<Long> distinctNumbers();

    /** Gives every saved copy of one number its new score. */
    @Modifying
    @Query("update SavedRoll r set r.pointsHundredths = :points, r.tier = :tier where r.hundredths = :hundredths")
    int rescore(long hundredths, long points, String tier);
}
