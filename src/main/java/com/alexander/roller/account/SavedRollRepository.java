package com.alexander.roller.account;

import java.util.List;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

/** Reads and saves rolls; Spring Data builds each query from the method's name. */
public interface SavedRollRepository extends JpaRepository<SavedRoll, Long> {

    /** A player's rolls, newest first, a page at a time (Pageable says how many). */
    List<SavedRoll> findByPlayerOrderByRolledAtDesc(Player player, Pageable page);

    long countByPlayer(Player player);

    /** Everyone's rolls, highest score first: the start of the global leaderboard. */
    List<SavedRoll> findAllByOrderByPointsHundredthsDescRolledAtAsc(Pageable page);
}
