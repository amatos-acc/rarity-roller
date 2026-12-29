package com.alexander.roller.api;

import static org.junit.jupiter.api.Assertions.*;

import java.util.List;

import org.junit.jupiter.api.Test;

import com.alexander.roller.api.RollController.ExplainResponse;
import com.alexander.roller.api.RollController.NearMissView;
import com.alexander.roller.api.RollController.RollResponse;
import com.alexander.roller.api.RollController.TierView;
import com.alexander.roller.rarity.Leaderboard;
import com.alexander.roller.rarity.NearMisses;
import com.alexander.roller.rarity.Odds;
import com.alexander.roller.rarity.RarityEngine;
import com.alexander.roller.roll.Roll;
import com.alexander.roller.roll.RollService;

class RollControllerTest {

    // The controller is a plain class, so a test can build it without starting Spring.
    private static final Odds ODDS = new Odds();
    private static final Leaderboard BOARD = new Leaderboard(ODDS);
    private static final RarityEngine ENGINE = new RarityEngine(ODDS, BOARD);
    private final RollController controller = new RollController(new RollService(), ENGINE, BOARD, new RollViews(ENGINE, new NearMisses(ENGINE)));

    @Test
    void tiersListAll42WorstFirst() {
        List<TierView> tiers = controller.tiers();
        assertEquals(42, tiers.size());
        assertEquals("Oblivion", tiers.get(0).name());
        assertEquals("Common", tiers.get(15).name());
        assertEquals("Mythic", tiers.get(40).name());
        assertEquals("Infinite", tiers.get(41).name());
        assertEquals(15, tiers.stream().filter(TierView::bad).count());
        assertEquals(16, tiers.stream().filter(TierView::categoryTier).count());
    }

    @Test
    void tiersAddUpToEveryRollAndEveryCategory() {
        List<TierView> tiers = controller.tiers();
        assertEquals(Roll.OUTCOMES, tiers.stream().mapToLong(TierView::rolls).sum());
        assertEquals(controller.categories().size(), tiers.stream().mapToLong(TierView::categories).sum());
    }

    @Test
    void tierCutoffsMatchTheLeaderboard() {
        List<TierView> tiers = controller.tiers();
        TierView uncommon = tiers.get(16);
        assertEquals("Uncommon", uncommon.name());
        assertEquals(1_085.57, uncommon.minPoints());
        assertEquals(40.0, uncommon.categoryMaxOneIn());
        assertEquals(2.0, uncommon.rollOneIn());
        assertEquals(624.25, tiers.get(14).maxPoints());  // Dull ends just below Common's 624.26

        TierView notable = tiers.get(17);                  // a roll-only tier: no categories
        assertEquals("Notable", notable.name());
        assertFalse(notable.categoryTier());
        assertNull(notable.categoryMaxOneIn());
        assertEquals(0, notable.categories());
        assertEquals(4.0, notable.rollOneIn());

        TierView mythic = tiers.get(40);
        assertEquals(2_858_834.36, mythic.minPoints());
        assertEquals(3_083_079.42, mythic.maxPoints());   // just below Infinite
        assertNull(mythic.categoryMaxOneIn());   // the top category tier: no limit
        assertEquals(15, mythic.rolls());
        TierView infinite = tiers.get(41);
        assertEquals(3_083_079.43, infinite.minPoints());
        assertNull(infinite.maxPoints());        // no top
        assertFalse(infinite.categoryTier());    // rolls only
        assertEquals(5, infinite.rolls());

        TierView oblivion = tiers.get(0);
        assertNull(oblivion.rollOneIn());        // only the lowest score possible
        assertNull(oblivion.categoryMaxOneIn()); // bad tiers have no categories
        assertEquals(0, oblivion.categories());
        assertEquals(28, oblivion.rolls());
        assertEquals(280.75, oblivion.minPoints());
        assertEquals(280.75, oblivion.maxPoints());
    }

    @Test
    void explainSaysWhyAndWhyNot() {
        ExplainResponse yes = controller.explain("1001", "three-way-split");
        assertEquals("1,001.00", yes.display());
        assertTrue(yes.matches());
        assertFalse(yes.steps().isEmpty());
        assertEquals("Three-way split", yes.name());

        ExplainResponse no = controller.explain("60", "three-way-split");   // 60 = 2 × 2 × 3 × 5
        assertFalse(no.matches());
    }

    @Test
    void explainRejectsUnknownCategoriesAndBadNumbers() {
        assertThrows(IllegalArgumentException.class, () -> controller.explain("60", "no-such-category"));
        assertThrows(IllegalArgumentException.class, () -> controller.explain("lots", "three-way-split"));
    }

    @Test
    void nearMissesSayHowTheirNumberWouldHaveScored() {
        RollResponse roll = controller.check("77,017.73");   // one digit off the jackpot
        assertFalse(roll.nearMisses().isEmpty());
        for (NearMissView n : roll.nearMisses()) {
            RollResponse would = controller.check(n.display());
            assertEquals(would.tier(), n.tier(), n.display());
            assertEquals(would.bad(), n.bad(), n.display());
            assertEquals(would.points(), n.points(), 1e-9, n.display());
            assertEquals(would.oneIn(), n.oneIn(), 1e-9, n.display());
            assertEquals(would.bottomOneIn(), n.bottomOneIn(), 1e-9, n.display());
            assertTrue(n.oneIn() > roll.oneIn(), "a higher score is rarer: " + n.display());
            assertTrue(n.points() > roll.points(), "missing something rarer should cost points: " + n.display());
        }
    }
}
