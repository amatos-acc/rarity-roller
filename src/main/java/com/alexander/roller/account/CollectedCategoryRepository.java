package com.alexander.roller.account;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface CollectedCategoryRepository extends JpaRepository<CollectedCategory, Long> {

    List<CollectedCategory> findByPlayer(Player player);

    /** How many categories one player found for the first time since a moment, and when the last was. */
    record FoundCount(String username, long found, Instant reachedAt) {}

    /** Each player's first finds since a moment (everyone with at least one). */
    @Query("""
            select new com.alexander.roller.account.CollectedCategoryRepository$FoundCount(
                c.player.username, count(c), max(c.firstAt))
            from CollectedCategory c where c.firstAt >= :since group by c.player.username""")
    List<FoundCount> foundSince(Instant since);

    /** The ones among these categories the player already has. */
    List<CollectedCategory> findByPlayerAndCategoryIdIn(Player player, Collection<String> categoryIds);
}
