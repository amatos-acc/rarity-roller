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
    void tiersListAll50WorstFirst() {
        List<TierView> tiers = controller.tiers();
        assertEquals(50, tiers.size());
        assertEquals("Oblivion", tiers.get(0).name());
        assertEquals("Blighted", tiers.get(1).name());
        assertEquals("Meh", tiers.get(19).name());
        assertEquals("Common", tiers.get(20).name());
        assertEquals("Immortal", tiers.get(45).name());
        assertEquals("Mythic", tiers.get(46).name());
        assertEquals("Transcendent", tiers.get(47).name());
        assertEquals("Infinite", tiers.get(48).name());
        assertEquals("Zenith", tiers.get(49).name());
        assertEquals(20, tiers.stream().filter(TierView::bad).count());
        assertEquals(20, tiers.stream().filter(TierView::categoryTier).count());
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
        TierView uncommon = tiers.get(21);
        assertEquals("Uncommon", uncommon.name());
        assertEquals(1_138.83, uncommon.minPoints());
        assertEquals(21.0, uncommon.categoryMaxOneIn());
        assertEquals(2.0, uncommon.rollOneIn());
        assertEquals(702.52, tiers.get(18).maxPoints());  // Dull ends just below Meh's 702.53
        assertEquals(771.53, tiers.get(19).maxPoints());  // Meh ends just below Common's 771.54

        TierView noted = tiers.get(22);                    // one of the four newer category tiers
        assertEquals("Noted", noted.name());
        assertTrue(noted.categoryTier());
        assertEquals(54.0, noted.categoryMaxOneIn());
        assertEquals(3.0, noted.rollOneIn());   // growing steps: 1.5 times Uncommon

        TierView curious = tiers.get(24);                  // a roll-only tier: no categories
        assertEquals("Curious", curious.name());
        assertFalse(curious.categoryTier());
        assertNull(curious.categoryMaxOneIn());
        assertEquals(0, curious.categories());
        assertEquals(7.2, curious.rollOneIn());

        TierView mythic = tiers.get(46);
        assertEquals(2_858_834.36, mythic.minPoints());
        assertEquals(2_971_802.91, mythic.maxPoints());   // just below Transcendent
        assertNull(mythic.categoryMaxOneIn());   // the top category tier: no limit
        assertEquals(10, mythic.rolls());
        TierView transcendent = tiers.get(47);
        assertEquals(2_971_802.92, transcendent.minPoints());
        assertEquals(5, transcendent.rolls());
        TierView infinite = tiers.get(48);
        assertEquals(3_083_079.43, infinite.minPoints());
        assertEquals(3_730_234.40, infinite.maxPoints());   // just below Zenith
        assertEquals(3, infinite.rolls());
        TierView zenith = tiers.get(49);
        assertEquals(3_730_234.41, zenith.minPoints());
        assertNull(zenith.maxPoints());          // no top
        assertFalse(zenith.categoryTier());      // rolls only
        assertEquals(2, zenith.rolls());

        TierView oblivion = tiers.get(0);
        assertNull(oblivion.rollOneIn());        // only the lowest score possible
        assertNull(oblivion.categoryMaxOneIn()); // bad tiers have no categories
        assertEquals(0, oblivion.categories());
        assertEquals(26, oblivion.rolls());
        assertEquals(284.78, oblivion.minPoints());
        assertEquals(284.78, oblivion.maxPoints());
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
