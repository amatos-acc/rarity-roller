package com.alexander.roller.account;

import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface CollectedCategoryRepository extends JpaRepository<CollectedCategory, Long> {

    List<CollectedCategory> findByPlayer(Player player);

    /** The ones among these categories the player already has. */
    List<CollectedCategory> findByPlayerAndCategoryIdIn(Player player, Collection<String> categoryIds);
}
