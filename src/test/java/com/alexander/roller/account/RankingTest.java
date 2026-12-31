package com.alexander.roller.account;

import static org.junit.jupiter.api.Assertions.*;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;

import com.alexander.roller.account.RankingService.Board;
import com.alexander.roller.account.RankingService.PlayerEntry;
import com.alexander.roller.account.RankingService.Ranking;
import com.alexander.roller.account.RankingService.RollEntry;
import com.alexander.roller.account.RankingService.Window;

/**
 * The leaderboard on an empty database of its own ({@code @DataJpaTest}), with a fixed clock:
 * Wednesday 30 December 2026, 9:00 in Chicago, so "today" began at midnight there and "this
 * week" on Monday the 28th.
 */
@DataJpaTest
class RankingTest {

    @Autowired PlayerRepository players;
    @Autowired SavedRollRepository rolls;
    @Autowired CollectedCategoryRepository collected;
    @Autowired FoundCategoryDayRepository days;

    private static final ZoneId CHICAGO = ZoneId.of("America/Chicago");
    private static final Instant NOW = Instant.parse("2026-12-30T15:00:00Z");      // 9:00 in Chicago
    private static final Instant TODAY = Instant.parse("2026-12-30T07:00:00Z");    // 1:00 there
    private static final Instant MONDAY = Instant.parse("2026-12-28T12:00:00Z");
    private static final Instant LAST_MONTH = Instant.parse("2026-11-15T12:00:00Z");

    private RankingService rankings;
    private Player alex, sam, kim;

    @BeforeEach
    void setUp() {
        rankings = new RankingService(rolls, collected, days, players, CHICAGO, Clock.fixed(NOW, CHICAGO));
        alex = players.save(new Player("Alex", "hash", LAST_MONTH));
        sam = players.save(new Player("Sam", "hash", LAST_MONTH));
        kim = players.save(new Player("Kim", "hash", LAST_MONTH));
    }

    private void roll(Player p, long hundredths, long points, String tier, Instant at) {
        rolls.save(new SavedRoll(p, hundredths, points, tier, false, at));
    }

    @SuppressWarnings("unchecked")
    private <T> Ranking<T> board(Board board, Window window, String who) {
        return (Ranking<T>) rankings.ranking(board, window, who);
    }

    @Test
    void windowsStartAtMidnightAndOnMondayInTheLeaderboardsTimeZone() {
        assertEquals(Instant.EPOCH, rankings.since(Window.ALL));
        assertEquals(Instant.parse("2026-12-30T06:00:00Z"), rankings.since(Window.TODAY));   // midnight, UTC-6
        assertEquals(Instant.parse("2026-12-28T06:00:00Z"), rankings.since(Window.WEEK));
    }

    @Test
    void bestRollsAreOrderedByPointsAndTheOlderRollWinsATie() {
        roll(alex, 100, 5_000, "Rare", TODAY);
        roll(sam, 200, 9_000, "Epic", LAST_MONTH);
        roll(kim, 300, 5_000, "Rare", MONDAY);   // ties Alex's points, but is older

        Ranking<RollEntry> all = board(Board.ROLLS, Window.ALL, "alex");
        assertEquals(List.of("Sam", "Kim", "Alex"), all.entries().stream().map(RollEntry::username).toList());
        assertEquals(List.of(1, 2, 3), all.entries().stream().map(RollEntry::rank).toList());
        assertEquals("3.00", all.entries().get(1).display(), "Kim's roll: 300 hundredths");
        assertTrue(all.entries().get(2).mine());
        assertEquals(3, all.you().rank());
        assertEquals(3, all.placed());

        Ranking<RollEntry> week = board(Board.ROLLS, Window.WEEK, "alex");
        assertEquals(List.of("Kim", "Alex"), week.entries().stream().map(RollEntry::username).toList());
        Ranking<RollEntry> today = board(Board.ROLLS, Window.TODAY, "sam");
        assertEquals(List.of("Alex"), today.entries().stream().map(RollEntry::username).toList());
        assertNull(today.you(), "Sam hasn't rolled today");
    }

    @Test
    void yourPlaceIsShownEvenFarOutsideTheTop100() {
        for (int i = 0; i < 102; i++) roll(sam, i, 10_000 + i, "Epic", MONDAY);
        roll(alex, 7, 900, "Common", MONDAY);       // Alex's best
        roll(alex, 8, 100, "Common", TODAY);

        Ranking<RollEntry> all = board(Board.ROLLS, Window.ALL, "Alex");
        assertEquals(RankingService.TOP, all.entries().size());
        assertTrue(all.entries().stream().noneMatch(RollEntry::mine));
        assertEquals(103, all.you().rank());
        assertEquals("0.07", all.you().display(), "your best roll");
        assertEquals(104, all.placed());

        Ranking<RollEntry> today = board(Board.ROLLS, Window.TODAY, "alex");
        assertEquals(1, today.you().rank(), "today Alex only has the 0.08");
    }

    /** A category found on a day (as saving a roll records it), plus in the collection if new. */
    private void found(Player p, String id, Instant at) {
        days.save(new FoundCategoryDay(p, at.atZone(CHICAGO).toLocalDate(), id, at));
    }

    @Test
    void allTimeCollectorsRankByCollectionAndATieGoesToWhoGotThereFirst() {
        for (String id : List.of("a", "b", "c")) collected.save(new CollectedCategory(alex, id, 1, LAST_MONTH));
        collected.save(new CollectedCategory(alex, "d", 1, TODAY));
        for (String id : List.of("a", "b", "c", "d")) collected.save(new CollectedCategory(sam, id, 1, MONDAY));   // 4 too, sooner
        collected.save(new CollectedCategory(kim, "a", 1, TODAY));

        Ranking<PlayerEntry> all = board(Board.COLLECTORS, Window.ALL, "kim");
        assertEquals(List.of("Sam", "Alex", "Kim"), all.entries().stream().map(PlayerEntry::username).toList());
        assertEquals(List.of(4L, 4L, 1L), all.entries().stream().map(PlayerEntry::found).toList());
        assertEquals(3, all.you().rank());
    }

    @Test
    void weekAndTodayCollectorsCountEveryCategoryFoundInTheWindow() {
        // Alex: a and b last month, then a, b and c again this week (found before, still counts).
        found(alex, "a", LAST_MONTH);
        found(alex, "b", LAST_MONTH);
        found(alex, "a", MONDAY);
        found(alex, "b", MONDAY);
        found(alex, "c", TODAY);
        found(alex, "a", TODAY);            // a again today: once in the week, once today
        // Sam: a and b on Monday only.
        found(sam, "a", MONDAY);
        found(sam, "b", MONDAY);

        Ranking<PlayerEntry> week = board(Board.COLLECTORS, Window.WEEK, "sam");
        assertEquals(List.of("Alex", "Sam"), week.entries().stream().map(PlayerEntry::username).toList());
        assertEquals(List.of(3L, 2L), week.entries().stream().map(PlayerEntry::found).toList());
        assertEquals(2, week.you().rank());

        Ranking<PlayerEntry> today = board(Board.COLLECTORS, Window.TODAY, "alex");
        assertEquals(List.of("Alex"), today.entries().stream().map(PlayerEntry::username).toList());
        assertEquals(2L, today.entries().get(0).found(), "a and c today");
        assertEquals(1, today.you().rank());
        Ranking<PlayerEntry> samToday = board(Board.COLLECTORS, Window.TODAY, "sam");
        assertNull(samToday.you());
    }

    @Test
    void aWeekTieGoesToWhoReachedThatManyFirst() {
        found(alex, "a", MONDAY);
        found(alex, "b", TODAY);
        found(sam, "a", MONDAY);
        found(sam, "b", MONDAY.plusSeconds(60));   // Sam had both on Monday, Alex only today
        Ranking<PlayerEntry> week = board(Board.COLLECTORS, Window.WEEK, "alex");
        assertEquals(List.of("Sam", "Alex"), week.entries().stream().map(PlayerEntry::username).toList());
    }

    @Test
    void rareFindsCountEveryRareRollThenTheRarestBestFind() {
        roll(alex, 6_900, 500, "Relic", LAST_MONTH);
        roll(alex, 6_900, 500, "Relic", MONDAY);              // the same number again: a second find
        roll(alex, 77_777_777, 1_000, "Legendary", MONDAY);
        roll(sam, 1, 3_000, "Mythic", TODAY);
        roll(sam, 2, 2_000, "Relic", TODAY);
        roll(sam, 3, 2_100, "Relic", TODAY);
        roll(kim, 4, 400, "Arcane", TODAY);                    // Arcane isn't a rare tier

        Ranking<PlayerEntry> all = board(Board.RARE, Window.ALL, "kim");
        // Alex and Sam both have 3; Sam's best (Mythic) is rarer than Alex's (Legendary).
        assertEquals(List.of("Sam", "Alex"), all.entries().stream().map(PlayerEntry::username).toList());
        assertEquals(List.of(3L, 3L), all.entries().stream().map(PlayerEntry::found).toList());
        assertEquals("Mythic", all.entries().get(0).bestTier());
        assertNull(all.you(), "Kim has no rare rolls");

        Ranking<PlayerEntry> week = board(Board.RARE, Window.WEEK, "alex");
        assertEquals(List.of(3L, 2L), week.entries().stream().map(PlayerEntry::found).toList(), "Alex's older Relic is out");
        assertEquals(2, week.you().rank());
    }
}
