package com.alexander.roller.account;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface FoundCategoryDayRepository extends JpaRepository<FoundCategoryDay, Long> {

    /** One category a player found on some day of a window, and when (for "Top collectors"). */
    record DayFind(String username, String categoryId, Instant firstAt) {}

    @Query("""
            select new com.alexander.roller.account.FoundCategoryDayRepository$DayFind(
                f.player.username, f.categoryId, f.firstAt)
            from FoundCategoryDay f where f.day >= :from""")
    List<DayFind> foundFrom(LocalDate from);

    /** The ones among these categories the player already has for this day. */
    @Query("select f.categoryId from FoundCategoryDay f where f.player = :player and f.day = :day and f.categoryId in :ids")
    List<String> alreadyFound(Player player, LocalDate day, Collection<String> ids);
}
