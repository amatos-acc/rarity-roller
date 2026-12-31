package com.alexander.roller.account;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface CollectedCategoryRepository extends JpaRepository<CollectedCategory, Long> {

    List<CollectedCategory> findByPlayer(Player player);

    /** Forgets a player's whole collection (Reset collection). */
    @Modifying
    @Query("delete from CollectedCategory c where c.player = :player")
    int deleteByPlayer(Player player);

    /** How many different categories one player found in a leaderboard window, and when the last came. */
    record FoundCount(String username, long found, Instant reachedAt) {}

    /** The ones among these categories the player already has. */
    List<CollectedCategory> findByPlayerAndCategoryIdIn(Player player, Collection<String> categoryIds);
}
