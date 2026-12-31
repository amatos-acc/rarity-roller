package com.alexander.roller.account;

import static org.junit.jupiter.api.Assertions.*;

import java.time.Instant;
import java.util.List;

import org.junit.jupiter.api.Test;

import jakarta.persistence.EntityManager;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;

/**
 * Runs the Flyway migration on the in-memory test database, then saves and reads players and
 * rolls through the repositories. {@code @DataJpaTest} starts only the database part of the app,
 * and rolls back every test afterwards so they don't see each other's rows.
 */
@DataJpaTest
class AccountRepositoryTest {

    @Autowired PlayerRepository players;
    @Autowired SavedRollRepository rolls;
    @Autowired EntityManager entityManager;

    private static final Instant T0 = Instant.parse("2026-12-31T12:00:00Z");

    @Test
    void findsAPlayerByNameInAnyCase() {
        Player alex = players.save(new Player("Alex", "hash", T0));
        assertNotNull(alex.getId());                       // the database gave it an id
        assertEquals("alex", alex.getUsernameKey());
        assertTrue(players.findByUsernameKey(Player.keyOf("ALEX")).isPresent());
        assertTrue(players.existsByUsernameKey("alex"));
        assertFalse(players.existsByUsernameKey("sam"));
    }

    @Test
    void twoPlayersCantShareANameInDifferentCase() {
        players.saveAndFlush(new Player("Alex", "hash", T0));
        assertThrows(DataIntegrityViolationException.class,
                () -> players.saveAndFlush(new Player("alex", "hash", T0)));
    }

    @Test
    void historyIsNewestFirstAndLeaderboardIsHighestFirst() {
        Player alex = players.save(new Player("Alex", "hash", T0));
        Player sam = players.save(new Player("Sam", "hash", T0));
        rolls.save(new SavedRoll(alex, 123_456, 150_000, "Uncommon", false, T0));
        rolls.save(new SavedRoll(alex, -4_000, 900_000, "Rare", false, T0.plusSeconds(60)));
        rolls.save(new SavedRoll(sam, 314, 28_139_737_500L, "Immortal", true, T0.plusSeconds(30)));

        List<SavedRoll> history = rolls.findByPlayerAndRolledAtAfterOrderByRolledAtDescIdDesc(alex, Instant.EPOCH, PageRequest.of(0, 10));
        assertEquals(List.of(-4_000L, 123_456L), history.stream().map(SavedRoll::getHundredths).toList());
        assertEquals(2, rolls.countByPlayer(alex));

        List<SavedRoll> top = rolls.findAllByOrderByPointsHundredthsDescRolledAtAsc(PageRequest.of(0, 2));
        assertEquals("Immortal", top.get(0).getTier());
        assertEquals("Sam", top.get(0).getPlayer().getUsername());
        assertTrue(top.get(0).isPvp());
        assertEquals("Rare", top.get(1).getTier());
    }

    @Test
    void deletingAPlayerDeletesTheirRolls() {
        Player alex = players.save(new Player("Alex", "hash", T0));
        rolls.save(new SavedRoll(alex, 1, 1, "Common", false, T0));
        rolls.flush();
        // Forget the objects Hibernate is holding, as a new request would: the database itself
        // removes the rolls ("on delete cascade"), not Hibernate.
        entityManager.clear();
        players.deleteById(alex.getId());
        players.flush();
        assertEquals(0, rolls.count());
    }
}
