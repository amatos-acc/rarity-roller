package com.alexander.roller.pvp;

import static org.junit.jupiter.api.Assertions.*;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Deque;
import java.util.List;
import java.util.Random;

import org.junit.jupiter.api.Test;

import com.alexander.roller.api.RollController.CategoryView;
import com.alexander.roller.api.RollController.RollResponse;
import com.alexander.roller.pvp.Room.Phase;
import com.alexander.roller.pvp.Room.RoomView;

/** Plays whole matches with loaded dice: each roll comes off a list the test wrote. */
class RoomTest {

    private static final CategoryView SEVENS = category("sevens");
    private final Deque<RollResponse> dice = new ArrayDeque<>();
    private long now = 1_000_000;
    private final Room room = new Room("ABCDEF", dice::pop, List.of(SEVENS), new Random(1), () -> now);

    private static CategoryView category(String id) {
        return new CategoryView(id, id, "", "Test", "1.00", "Common", 5, 40_000_000, 2.24);
    }

    /** A roll worth this many points, matching the given categories. */
    private static RollResponse roll(double points, String tier, CategoryView... matches) {
        return new RollResponse(0, "0.00", tier, false, 2, 2, points, 0, 0, Arrays.asList(matches), List.of(), null);
    }

    private void load(RollResponse... rolls) {
        dice.addAll(List.of(rolls));
    }

    private RoomView view() {
        return room.view();
    }

    private Room.PlayerView player(String id) {
        return view().players().stream().filter(p -> p.id().equals(id)).findFirst().orElseThrow();
    }

    /** A category worth this many points, as Showstopper compares them. */
    private static CategoryView worth(String id, double points) {
        return new CategoryView(id, id, "", "Test", "1.00", "Rare", 400, 500_000, points);
    }

    private int wins(String id) {
        return view().players().stream().filter(p -> p.id().equals(id)).findFirst().orElseThrow().wins();
    }

    /** Ends the reveal, as the timer would. */
    private void nextRound() {
        room.advance(room.stamp());
    }

    @Test
    void classicDuelGoesToWhoeverTakesTwoOfThree() {
        room.join("a", "Alex");
        room.join("s", "Sam");
        room.start("a");
        assertEquals(Phase.ROLLING, view().phase());

        load(roll(50, "Uncommon"), roll(30, "Common"));
        room.roll("a");
        assertEquals(Phase.ROLLING, view().phase(), "waits for everyone");
        assertNull(view().lastRound(), "rolls stay secret until everyone has rolled");
        room.roll("s");
        assertEquals(Phase.REVEAL, view().phase());
        assertEquals(List.of("a"), view().lastRound().winnerIds());
        assertEquals(1, wins("a"));

        nextRound();
        assertEquals(2, view().round());
        load(roll(10, "Dull"), roll(80, "Unusual"));   // dice go in rolling order: Sam first this time
        room.roll("s");
        room.roll("a");
        nextRound();   // 2-0 with one round left: nobody can catch Alex
        assertEquals(Phase.LOBBY, view().phase());
        assertEquals("Alex", view().lastMatch().winner());
        assertEquals(1, view().players().get(0).matchesWon(), "the series score");
    }

    @Test
    void limboGoesToTheFewestPoints() {
        room.join("a", "Alex");
        room.join("s", "Sam");
        room.configure("a", Mode.LIMBO, 1);
        room.start("a");
        load(roll(50, "Uncommon"), roll(9, "Abyssal"));
        room.roll("a");
        room.roll("s");
        assertEquals(List.of("s"), view().lastRound().winnerIds());
        nextRound();
        assertEquals("Sam", view().lastMatch().winner());
    }

    @Test
    void bountyBeatsPointsAndPointsDecideWhenNobodyHitsIt() {
        room.join("a", "Alex");
        room.join("s", "Sam");
        room.configure("a", Mode.BOUNTY, 3);
        room.start("a");
        assertEquals("sevens", view().bounty().id());

        load(roll(900, "Epic"), roll(20, "Common", SEVENS));
        room.roll("a");
        room.roll("s");
        assertEquals(List.of("s"), view().lastRound().winnerIds(), "the bounty wins despite fewer points");
        assertTrue(view().lastRound().rolls().get(1).bountyHit());

        nextRound();
        load(roll(900, "Epic"), roll(20, "Common"));
        room.roll("a");
        room.roll("s");
        assertEquals(List.of("a"), view().lastRound().winnerIds(), "no bounty: more points wins");
    }

    @Test
    void anExactTieIsSettledBySuddenDeathForTheSameRound() {
        room.join("a", "Alex");
        room.join("s", "Sam");
        room.join("k", "Kim");
        room.start("a");
        load(roll(40, "Common"), roll(40, "Common"), roll(10, "Dull"));
        room.roll("a");
        room.roll("s");
        room.roll("k");
        assertTrue(view().lastRound().tie());
        assertEquals(0, wins("a") + wins("s") + wins("k"), "nobody takes a tied round yet");

        nextRound();
        assertTrue(view().suddenDeath());
        assertEquals(1, view().round(), "still round 1");
        assertThrows(IllegalStateException.class, () -> room.roll("k"), "Kim sits it out");
        load(roll(5, "Dull"), roll(60, "Uncommon"));
        room.roll("a");
        room.roll("s");
        assertEquals(List.of("s"), view().lastRound().winnerIds());
        assertEquals(1, wins("s"));
    }

    @Test
    void aPartyTiedAtTheEndPlaysOffBetweenTheLeaders() {
        room.join("a", "Alex");
        room.join("s", "Sam");
        room.join("k", "Kim");
        room.configure("a", Mode.CLASSIC, 3);
        room.start("a");
        // Round 1: Alex. Round 2: Sam. Round 3: Kim. Everyone has 1 win.
        String[] winners = { "a", "s", "k" };
        for (String winner : winners) {
            for (String p : List.of("a", "s", "k")) load(roll(p.equals(winner) ? 90 : 10 + p.length(), "Common"));
            room.roll("a");
            room.roll("s");
            room.roll("k");
            nextRound();
        }
        // Three-way tie after the last round: a sudden death among all three leaders.
        assertTrue(view().suddenDeath());
        assertEquals(Phase.ROLLING, view().phase());
        load(roll(10, "Dull"), roll(70, "Uncommon"), roll(20, "Common"));
        room.roll("a");
        room.roll("s");
        room.roll("k");
        nextRound();
        assertEquals(Phase.LOBBY, view().phase());
        assertEquals("Sam", view().lastMatch().winner());
        assertEquals(2, view().lastMatch().standings().get(0).wins());
    }

    @Test
    void whenTimeRunsOutTheServerRollsForWhoeverWaited() {
        room.join("a", "Alex");
        room.join("s", "Sam");
        room.start("a");
        assertEquals(now + Room.ROLL_MILLIS, view().deadline());
        load(roll(50, "Uncommon"), roll(30, "Common"));
        room.roll("a");
        int stamp = room.stamp();
        room.timeUp(stamp - 1);   // a timer from an older phase does nothing
        assertEquals(Phase.ROLLING, view().phase());
        room.timeUp(stamp);
        assertEquals(Phase.REVEAL, view().phase());
        assertEquals(2, view().lastRound().rolls().size(), "Sam was rolled for");
    }

    @Test
    void leavingMidMatchIsAForfeit() {
        room.join("a", "Alex");
        room.join("s", "Sam");
        room.start("a");
        room.leave("a");
        assertEquals(Phase.LOBBY, view().phase());
        assertEquals("Sam", view().lastMatch().winner());
        assertEquals("Alex", view().lastMatch().forfeitBy());
        assertEquals("s", view().hostId(), "the host role passes on");
    }

    @Test
    void aPartyPlaysOnWhenSomeoneLeaves() {
        room.join("a", "Alex");
        room.join("s", "Sam");
        room.join("k", "Kim");
        room.start("a");
        load(roll(50, "Uncommon"), roll(30, "Common"));
        room.roll("a");
        room.roll("s");
        room.leave("k");   // Kim was the last one we waited for
        assertEquals(Phase.REVEAL, view().phase());
        assertEquals(2, view().players().size());
    }

    @Test
    void roomRules() {
        assertEquals("Alex", room.join("a", "  Alex  "));
        assertEquals("alex 2", room.join("b", "alex"), "names are unique, ignoring case");
        assertEquals("Player", room.join("c", "   "));
        assertEquals(Room.NAME_LENGTH, room.join("d", "A very very long nickname here").length());
        assertThrows(IllegalStateException.class, () -> room.start("b"), "only the host starts");
        assertThrows(IllegalArgumentException.class, () -> room.configure("a", Mode.CLASSIC, 4));
        for (int i = 0; i < 4; i++) room.join("x" + i, "X");
        assertThrows(IllegalStateException.class, () -> room.join("late", "Late"), "8 is the most");

        Room small = new Room("QWERTY", dice::pop, List.of(SEVENS), new Random(1), () -> now);
        small.join("a", "Alex");
        assertThrows(IllegalStateException.class, () -> small.start("a"), "needs 2 players");
        small.join("s", "Sam");
        small.start("a");
        assertThrows(IllegalStateException.class, () -> small.join("k", "Kim"), "no joining mid-match");
    }

    @Test
    void cardsOpenWorstFirstAndTheWinnerLast() {
        room.join("a", "Alex");
        room.join("s", "Sam");
        room.join("k", "Kim");
        room.start("a");
        load(roll(50, "Uncommon"), roll(10, "Dull"), roll(90, "Unusual"));
        room.roll("a");
        room.roll("s");
        room.roll("k");
        assertEquals(List.of("s", "a", "k"), view().lastRound().revealOrder(), "Classic: fewest points first");
        assertEquals(List.of("a", "s", "k"), view().lastRound().rolls().stream().map(r -> r.playerId()).toList(),
                "the cards themselves stay in joining order");
    }

    @Test
    void revealOrderFollowsEachModesRule() {
        var rolls = new java.util.LinkedHashMap<String, RollResponse>();
        rolls.put("a", roll(50, "Uncommon"));
        rolls.put("s", roll(10, "Dull", SEVENS));
        rolls.put("k", roll(90, "Unusual"));
        assertEquals(List.of("k", "a", "s"), Mode.LIMBO.revealOrder(rolls, null), "Limbo: most points first");
        assertEquals(List.of("a", "k", "s"), Mode.BOUNTY.revealOrder(rolls, SEVENS), "the bounty hunter opens last");
        assertEquals(List.of("s"), Mode.BOUNTY.winners(rolls, SEVENS));
    }

    @Test
    void rarerRoundsSpinLongerAndTheRoomWaitsForTheWholeShow() {
        assertEquals(Room.SPIN_MILLIS, Room.spinMillis(List.of(roll(30, "Common"), roll(50, "Rare"))));
        assertEquals(9_000, Room.spinMillis(List.of(roll(30, "Common"), roll(60_000, "Mythic"))));
        assertEquals(9_000, Room.spinMillis(List.of(roll(8, "Oblivion"), roll(50, "Uncommon"))), "rare bad rolls too");

        room.join("a", "Alex");
        room.join("s", "Sam");
        room.join("k", "Kim");
        room.start("a");
        load(roll(50, "Uncommon"), roll(10, "Dull"), roll(3_000, "Epic"));
        room.roll("a");
        room.roll("s");
        room.roll("k");
        assertEquals(3_000, view().lastRound().spinMillis());
        // Spin, bounce, two losing cards opening one by one, then Epic's 6.3 s effect and a second more.
        assertEquals(now + 3_000 + Room.SETTLE_MILLIS + 2 * Room.FLIP_MILLIS + 13_600, view().nextAt());
        assertEquals(70_000, Room.effectMillis(roll(60_000, "Mythic")));   // its 69 s effect and a second more
        assertEquals(Room.TIE_MILLIS, Room.effectMillis(roll(50, "Uncommon")), "no effect: the usual pause");
    }

    @Test
    void bountiesFavourCommonCategoriesByOneOverPoints() {
        CategoryView common = new CategoryView("easy", "easy", "", "Test", "1.00", "Common", 4, 50_000_000, 2);
        CategoryView rare = new CategoryView("hard", "hard", "", "Test", "1.00", "Rare", 400, 500_000, 20);
        Random random = new Random(7);
        int easy = 0, picks = 20_000;
        for (int i = 0; i < picks; i++) {
            if (Room.weightedPick(List.of(common, rare), random) == common) easy++;
        }
        // Weights 1/2 and 1/20: the common one should come up 10 times in 11, about 90.9%.
        assertEquals(10.0 / 11, (double) easy / picks, 0.01);
        assertTrue(easy < picks, "the rare one still comes up");
    }

    @Test
    void showstopperGoesToTheRarestSingleCategory() {
        CategoryView huge = worth("huge", 5_000), small = worth("small", 300), tiny = worth("tiny", 200);
        var rolls = new java.util.LinkedHashMap<String, RollResponse>();
        rolls.put("a", roll(9_000, "Epic", small, tiny, tiny, tiny));   // many matches, more points
        rolls.put("s", roll(5_200, "Rare", huge));                       // one huge match
        rolls.put("k", roll(40, "Common"));                              // no matches at all
        assertEquals(List.of("s"), Mode.SHOWSTOPPER.winners(rolls, null));
        assertEquals(List.of("k", "a", "s"), Mode.SHOWSTOPPER.revealOrder(rolls, null));

        rolls.put("s", roll(300, "Common", small));   // the same rarest category: points decide
        assertEquals(List.of("a"), Mode.SHOWSTOPPER.winners(rolls, null));
    }

    @Test
    void doubleOrNothingKeepsOrRerollsAndTheRerollIsFinal() {
        room.join("a", "Alex");
        room.join("s", "Sam");
        room.configure("a", Mode.GAMBLE, 1);
        room.start("a");
        assertEquals(now + Room.GAMBLE_MILLIS, view().deadline(), "more time to decide");

        load(roll(500, "Noted"), roll(80, "Common"), roll(20, "Dull"));
        room.roll("a");
        assertEquals(500, room.pendingRoll("a").points(), "Alex sees his first roll");
        assertNull(room.pendingRoll("s"), "Sam doesn't");
        assertTrue(player("a").deciding());
        assertFalse(player("a").rolled());
        assertThrows(IllegalStateException.class, () -> room.decide("s", true), "roll before deciding");

        room.decide("a", false);           // Alex keeps 500
        room.roll("s");                    // Sam's 80...
        room.decide("s", true);            // ...thrown away for a 20: it stands
        assertEquals(Phase.REVEAL, view().phase());
        assertEquals(List.of("a"), view().lastRound().winnerIds());
        var sam = view().lastRound().rolls().get(1);
        assertEquals(20, sam.roll().points());
        assertEquals(80, sam.discarded().points(), "the thrown-away roll shows at the reveal");
        assertNull(view().lastRound().rolls().get(0).discarded());
    }

    @Test
    void doubleOrNothingKeepsTheFirstRollWhenTimeRunsOut() {
        room.join("a", "Alex");
        room.join("s", "Sam");
        room.configure("a", Mode.GAMBLE, 1);
        room.start("a");
        load(roll(500, "Noted"), roll(80, "Common"));
        room.roll("a");                    // looks, but never decides; Sam never rolls
        room.timeUp(room.stamp());
        assertEquals(500, view().lastRound().rolls().get(0).roll().points(), "kept");
        assertEquals(80, view().lastRound().rolls().get(1).roll().points(), "rolled for");
    }

    @Test
    void everyFinalRollIsReportedForSavingButNotAThrownAwayOne() {
        List<String> kept = new ArrayList<>();
        room.whenKept((id, roll) -> kept.add(id + ":" + (int) roll.points()));
        room.join("a", "Alex");
        room.join("s", "Sam");
        room.join("k", "Kim");
        room.configure("a", Mode.GAMBLE, 1);
        room.start("a");
        load(roll(10, "Dull"), roll(400, "Noted"), roll(80, "Common"), roll(60, "Common"));
        room.roll("a");
        room.decide("a", true);            // throws 10 away, rolls 400
        room.roll("s");                    // 80, still deciding when time runs out
        room.timeUp(room.stamp());         // Sam keeps 80; Kim never rolled and gets 60
        assertEquals(List.of("a:400", "s:80", "k:60"), kept);
    }

    @Test
    void lastOneStandingKnocksOutTheLowestUntilOneIsLeft() {
        room.join("a", "Alex");
        room.join("s", "Sam");
        assertThrows(IllegalArgumentException.class, () -> room.configure("a", null, 3));
        room.configure("a", Mode.ELIMINATION, 3);
        assertThrows(IllegalStateException.class, () -> room.start("a"), "needs 3 players");
        room.join("k", "Kim");
        room.join("j", "Jo");
        room.start("a");

        load(roll(50, "Uncommon"), roll(10, "Dull"), roll(90, "Unusual"), roll(70, "Uncommon"));
        room.roll("a");
        room.roll("s");
        room.roll("k");
        room.roll("j");
        assertEquals(List.of("s"), view().lastRound().winnerIds(), "the round is decided for the lowest roll");
        assertEquals("s", view().lastRound().revealOrder().get(3), "and their card opens last");
        assertTrue(player("s").out());

        nextRound();
        assertFalse(player("s").contender(), "knocked-out players sit out");
        assertThrows(IllegalStateException.class, () -> room.roll("s"));
        // Alex and Jo tie for last: they alone play a sudden death, and the lower roll is out.
        load(roll(40, "Common"), roll(80, "Uncommon"), roll(40, "Common"));
        room.roll("a");
        room.roll("k");
        room.roll("j");
        assertTrue(view().lastRound().tie());
        nextRound();
        assertTrue(view().suddenDeath());
        assertFalse(player("k").contender());
        load(roll(60, "Uncommon"), roll(30, "Common"));
        room.roll("a");
        room.roll("j");
        assertTrue(player("j").out());

        nextRound();
        assertEquals(3, view().round());
        load(roll(100, "Unusual"), roll(20, "Common"));
        room.roll("a");
        room.roll("k");
        nextRound();
        assertEquals(Phase.LOBBY, view().phase());
        assertEquals("Alex", view().lastMatch().winner());
        assertEquals(List.of("Alex", "Kim", "Jo", "Sam"),
                view().lastMatch().standings().stream().map(Room.Standing::name).toList(), "ranked by how long they lasted");
    }

    @Test
    void lastOneStandingEndsWhenOnlyOnePlayerIsLeftIn() {
        room.join("a", "Alex");
        room.join("s", "Sam");
        room.join("k", "Kim");
        room.configure("a", Mode.ELIMINATION, 3);
        room.start("a");
        load(roll(50, "Uncommon"), roll(10, "Dull"), roll(90, "Unusual"));
        room.roll("a");
        room.roll("s");
        room.roll("k");
        nextRound();       // Sam is out; Alex and Kim are left
        room.leave("k");   // Kim leaves: Alex is the last one standing
        assertEquals(Phase.LOBBY, view().phase());
        assertEquals("Alex", view().lastMatch().winner());
        assertEquals("Kim", view().lastMatch().forfeitBy());
    }

    @Test
    void wildcardPlaysADifferentModeEachRound() {
        room.join("a", "Alex");
        room.join("s", "Sam");
        room.configure("a", Mode.WILDCARD, 7);
        room.start("a");
        Mode before = null;
        for (int i = 0; i < 7 && view().phase() != Phase.LOBBY; i++) {
            Mode mode = view().roundMode();
            assertTrue(Mode.WILD.contains(mode), mode + " is a per-round mode");
            assertNotEquals(before, mode, "never the same mode twice in a row");
            assertEquals(mode == Mode.BOUNTY, view().bounty() != null, "a bounty only in Bounty rounds");
            before = mode;
            load(roll(50 + i, "Uncommon"), roll(10, "Dull"), roll(10, "Dull"), roll(10, "Dull"));
            room.roll("a");
            if (mode == Mode.GAMBLE) room.decide("a", false);
            room.roll("s");
            if (mode == Mode.GAMBLE) room.decide("s", false);
            assertEquals(mode, view().lastRound().mode());
            dice.clear();
            nextRound();
        }
    }

    @Test
    void cardsStayInSeatingOrderWhoeverRollsFirst() {
        room.join("a", "Alex");
        room.join("s", "Sam");
        room.start("a");
        load(roll(30, "Common"), roll(50, "Uncommon"));
        room.roll("s");   // Sam rolls first
        room.roll("a");
        assertEquals(List.of("a", "s"), view().lastRound().rolls().stream().map(r -> r.playerId()).toList());
        assertEquals(30, view().lastRound().rolls().get(1).roll().points(), "Sam's roll stays Sam's");
    }
}
