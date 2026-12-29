package com.alexander.roller.rarity;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;

import com.alexander.roller.roll.Roll;

class LeaderboardTest {

    // Creating it also checks leaderboard.csv is up to date; if this fails, run LeaderboardCalculator.
    private final Leaderboard board = new Leaderboard(new Odds());

    @Test
    void everyRollIsOnTheLeaderboard() {
        assertEquals(Roll.OUTCOMES, board.atLeast(0));
        long total = 0;
        for (Tier t : Tier.values()) total += board.rollsInTier(t);
        assertEquals(Roll.OUTCOMES, total);
    }

    @Test
    void evenStepCutoffsAreExact() {
        // The 2x targets, counted over all 1,000,000,001 rolls (points in hundredths).
        assertEquals(108_557, board.minPoints(Tier.UNCOMMON));       // 1,085.57 points
        assertEquals(156_265, board.minPoints(Tier.NOTED));        // 1,562.65
        assertEquals(564_265, board.minPoints(Tier.RARE));           // 5,642.65
        assertEquals(1_155_207, board.minPoints(Tier.REMARKABLE));   // 11,552.07
        assertEquals(6_004_449, board.minPoints(Tier.HEROIC));       // 60,044.49
        assertEquals(12_183_880, board.minPoints(Tier.FABLED));      // 121,838.80
        assertEquals(25_549_293, board.minPoints(Tier.ARCANE));      // 255,492.93
        assertEquals(47_217_959, board.minPoints(Tier.CELESTIAL));   // 472,179.59
        assertEquals(67_597_209, board.minPoints(Tier.RELIC));       // 675,972.09
        assertEquals(168_519_052, board.minPoints(Tier.TITANIC));    // 1,685,190.52
        assertEquals(278_251_556, board.minPoints(Tier.IMMORTAL));   // 2,782,515.56
        assertEquals(9, board.rollsInTier(Tier.IMMORTAL));
        assertEquals(285_883_436, board.minPoints(Tier.MYTHIC));     // 2,858,834.36
        assertEquals(10, board.rollsInTier(Tier.MYTHIC));
        assertEquals(297_071_278, board.minPoints(Tier.TRANSCENDENT)); // 2,970,712.78: -1.62, #6 to #10
        assertEquals(5, board.rollsInTier(Tier.TRANSCENDENT));
        assertEquals(308_307_943, board.minPoints(Tier.INFINITE));   // 3,083,079.43: -343.00, #5
        assertEquals(3, board.rollsInTier(Tier.INFINITE));          // the top five, less Zenith's two
        assertEquals(373_023_441, board.minPoints(Tier.ZENITH));     // 3,730,234.41: -40.00, #2
        assertEquals(2, board.rollsInTier(Tier.ZENITH));            // the top two
        assertEquals(30, board.rollsInTier(Tier.PRIMORDIAL));
        assertEquals(60, board.rollsInTier(Tier.TITANIC));
        assertEquals(119, board.rollsInTier(Tier.LEGENDARY));
    }

    @Test
    void eachTierHoldsAboutHalfTheOneBelow() {
        // Uncommon to Titanic: each tier is twice as rare, so it holds about half as many rolls.
        // Above Titanic the top rolls are too few to split evenly (Primordial 30, Immortal 9,
        // Mythic 10, Transcendent 5, Infinite 5).
        Tier[] tiers = Tier.values();
        for (int i = Tier.NOTED.ordinal(); i <= Tier.TITANIC.ordinal(); i++) {
            double ratio = (double) board.rollsInTier(tiers[i - 1]) / board.rollsInTier(tiers[i]);
            assertTrue(ratio > 1.7 && ratio < 2.4, tiers[i].label() + " " + ratio);
        }
    }

    @Test
    void noTierIsEasierThanItsTarget() {
        Tier[] tiers = Tier.values();
        for (int i = 0; i < tiers.length; i++) {
            Tier t = tiers[i];
            if (t == Tier.COMMON || t == Tier.OBLIVION) continue;   // Common: the middle; Oblivion: no target
            if (t.isBad()) {
                long highest = board.minPoints(tiers[i + 1]) - 1;   // a bad tier counts from the bottom
                assertTrue(board.bottomOneIn(highest) >= t.rollOneIn(), t.label());
            } else {
                assertTrue(board.oneIn(board.minPoints(t)) >= t.rollOneIn(), t.label());
            }
        }
    }

    @Test
    void badTierCutoffsAreExact() {
        assertEquals(28_075, board.minPoints(Tier.OBLIVION));   // 280.75 the lowest score possible
        assertEquals(28, board.rollsInTier(Tier.OBLIVION));
        assertEquals(Tier.OBLIVION, board.tier(28_075));
        // The lowest scores come in big ties, so the rarest bad tiers hold more than their share.
        assertEquals(28_076, board.minPoints(Tier.BLIGHTED));
        assertEquals(646, board.rollsInTier(Tier.BLIGHTED));
        assertEquals(28_693, board.minPoints(Tier.DAMNED));
        assertEquals(666, board.rollsInTier(Tier.DAMNED));
        assertEquals(28_720, board.minPoints(Tier.PLAGUED));
        assertEquals(1_342, board.rollsInTier(Tier.PLAGUED));
        assertEquals(28_748, board.minPoints(Tier.WRETCHED));
        assertEquals(2_688, board.rollsInTier(Tier.WRETCHED));
        assertEquals(28_849, board.minPoints(Tier.SHATTERED));
        assertEquals(5_690, board.rollsInTier(Tier.SHATTERED));
        assertEquals(28_936, board.minPoints(Tier.FORSAKEN));
        assertEquals(10_758, board.rollsInTier(Tier.FORSAKEN));
        assertEquals(29_533, board.minPoints(Tier.ABYSSAL));
        assertEquals(32_324, board.minPoints(Tier.CURSED));
        assertEquals(33_811, board.minPoints(Tier.HAUNTED));
        assertEquals(34_862, board.minPoints(Tier.DOOMED));
        assertEquals(36_417, board.minPoints(Tier.GRIM));
        assertEquals(37_567, board.minPoints(Tier.DISMAL));
        assertEquals(38_735, board.minPoints(Tier.BLEAK));
        assertEquals(39_626, board.minPoints(Tier.DUD));
        assertEquals(41_649, board.minPoints(Tier.FLAT));
        assertEquals(46_899, board.minPoints(Tier.WILTED));
        assertEquals(52_693, board.minPoints(Tier.BLAND));
        assertEquals(56_824, board.minPoints(Tier.DULL));
        assertEquals(62_426, board.minPoints(Tier.MEH));
        assertEquals(73_323, board.minPoints(Tier.COMMON));
        assertEquals(45_447_929, board.rollsInTier(Tier.DULL));
        assertEquals(90_910_368, board.rollsInTier(Tier.MEH));
        assertEquals(Tier.SHATTERED, board.tier(28_935));
        assertEquals(Tier.FORSAKEN, board.tier(28_936));
        assertEquals(Tier.DULL, board.tier(62_425));
        assertEquals(Tier.MEH, board.tier(62_426));
        assertEquals(Tier.MEH, board.tier(73_322));
        assertEquals(Tier.COMMON, board.tier(73_323));
    }

    @Test
    void badTiersAreForRollsOnly() {
        for (Tier t : Tier.values()) {
            if (t.isBad()) assertFalse(Categories.ALL.stream().anyMatch(c -> new Odds().tier(c) == t), t.label());
        }
        assertEquals(Tier.COMMON, Tier.forOneIn(1));
    }

    @Test
    void rollOnlyTiersHaveNoCategories() {
        for (Tier t : Tier.values()) {
            if (!t.isBad() && !t.isCategoryTier()) {
                assertFalse(Categories.ALL.stream().anyMatch(c -> new Odds().tier(c) == t), t.label());
            }
        }
        assertEquals(20, java.util.Arrays.stream(Tier.values()).filter(Tier::isCategoryTier).count());
        assertEquals(Tier.SCARCE, Tier.forOneIn(131));   // just past Unusual's limit skips Curious
        // Every category tier holds 35 to 70 categories.
        Odds odds = new Odds();
        for (Tier t : Tier.values()) {
            if (!t.isCategoryTier()) continue;
            long n = Categories.ALL.stream().filter(c -> odds.tier(c) == t).count();
            assertTrue(n >= 35 && n <= 70, t.label() + " holds " + n);
        }
    }

    @Test
    void tiersFollowTheCutoffs() {
        assertEquals(Tier.COMMON, board.tier(108_556));   // just below Uncommon
        assertEquals(Tier.UNCOMMON, board.tier(108_557));
        assertEquals(Tier.CELESTIAL, board.tier(67_597_208));
        assertEquals(Tier.RELIC, board.tier(67_597_209));
        assertEquals(Tier.MYTHIC, board.tier(297_071_277));
        assertEquals(Tier.TRANSCENDENT, board.tier(297_071_278));
        assertEquals(Tier.TRANSCENDENT, board.tier(308_307_942));
        assertEquals(Tier.INFINITE, board.tier(308_307_943));
        assertEquals(Tier.INFINITE, board.tier(373_023_440));
        assertEquals(Tier.ZENITH, board.tier(373_023_441));
        assertEquals(Tier.ZENITH, board.tier(416_956_373));   // 0.00, the top roll
        // More points never means a lower tier.
        Tier previous = Tier.values()[0];
        for (long p = 0; p <= 420_000_000; p += 997) {
            Tier t = board.tier(p);
            assertTrue(t.compareTo(previous) >= 0, "points " + p);
            previous = t;
        }
    }

}
