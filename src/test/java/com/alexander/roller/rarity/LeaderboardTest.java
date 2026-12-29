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
        assertEquals(156_265, board.minPoints(Tier.NOTABLE));        // 1,562.65
        assertEquals(564_265, board.minPoints(Tier.RARE));           // 5,642.65
        assertEquals(1_155_207, board.minPoints(Tier.REMARKABLE));   // 11,552.07
        assertEquals(6_004_449, board.minPoints(Tier.HEROIC));       // 60,044.49
        assertEquals(12_183_880, board.minPoints(Tier.FABLED));      // 121,838.80
        assertEquals(25_549_293, board.minPoints(Tier.ARCANE));      // 255,492.93
        assertEquals(47_217_959, board.minPoints(Tier.CELESTIAL));   // 472,179.59
        assertEquals(67_597_209, board.minPoints(Tier.RELIC));       // 675,972.09
        assertEquals(168_519_052, board.minPoints(Tier.TITANIC));    // 1,685,190.52
        assertEquals(285_883_436, board.minPoints(Tier.MYTHIC));     // 2,858,834.36
        assertEquals(15, board.rollsInTier(Tier.MYTHIC));
        assertEquals(308_307_943, board.minPoints(Tier.INFINITE));   // 3,083,079.43: -343.00, #5
        assertEquals(5, board.rollsInTier(Tier.INFINITE));          // the top five
        assertEquals(39, board.rollsInTier(Tier.PRIMORDIAL));
        assertEquals(60, board.rollsInTier(Tier.TITANIC));
        assertEquals(119, board.rollsInTier(Tier.LEGENDARY));
    }

    @Test
    void eachTierHoldsAboutHalfTheOneBelow() {
        // Uncommon to Titanic: each tier is twice as rare, so it holds about half as many rolls.
        // Primordial holds fewer (39 against Titanic's 60): Mythic's target (1 in 50,000,000) is
        // 3 times Primordial's, not 2, so Mythic takes a bigger share off its top.
        Tier[] tiers = Tier.values();
        for (int i = Tier.NOTABLE.ordinal(); i <= Tier.TITANIC.ordinal(); i++) {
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
        assertEquals(28_076, board.minPoints(Tier.FORSAKEN));
        assertEquals(11_032, board.rollsInTier(Tier.FORSAKEN));
        assertEquals(28_936, board.minPoints(Tier.ABYSSAL));
        assertEquals(10_758, board.rollsInTier(Tier.ABYSSAL));
        assertEquals(29_533, board.minPoints(Tier.CURSED));
        assertEquals(32_324, board.minPoints(Tier.HAUNTED));
        assertEquals(33_811, board.minPoints(Tier.DOOMED));
        assertEquals(34_862, board.minPoints(Tier.GRIM));
        assertEquals(36_417, board.minPoints(Tier.DISMAL));
        assertEquals(37_567, board.minPoints(Tier.GLOOMY));
        assertEquals(38_735, board.minPoints(Tier.BLEAK));
        assertEquals(39_626, board.minPoints(Tier.DUD));
        assertEquals(41_649, board.minPoints(Tier.FLAT));
        assertEquals(46_899, board.minPoints(Tier.DRAB));
        assertEquals(52_693, board.minPoints(Tier.BLAND));
        assertEquals(56_824, board.minPoints(Tier.DULL));
        assertEquals(62_426, board.minPoints(Tier.COMMON));
        assertEquals(45_447_929, board.rollsInTier(Tier.DULL));
        assertEquals(Tier.FORSAKEN, board.tier(28_935));
        assertEquals(Tier.ABYSSAL, board.tier(28_936));
        assertEquals(Tier.DULL, board.tier(62_425));
        assertEquals(Tier.COMMON, board.tier(62_426));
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
        assertEquals(16, java.util.Arrays.stream(Tier.values()).filter(Tier::isCategoryTier).count());
        assertEquals(Tier.UNUSUAL, Tier.forOneIn(41));   // just past Uncommon's limit skips Notable
    }

    @Test
    void tiersFollowTheCutoffs() {
        assertEquals(Tier.COMMON, board.tier(108_556));   // just below Uncommon
        assertEquals(Tier.UNCOMMON, board.tier(108_557));
        assertEquals(Tier.CELESTIAL, board.tier(67_597_208));
        assertEquals(Tier.RELIC, board.tier(67_597_209));
        assertEquals(Tier.MYTHIC, board.tier(308_307_942));
        assertEquals(Tier.INFINITE, board.tier(308_307_943));
        assertEquals(Tier.INFINITE, board.tier(416_956_373)); // 0.00, the top roll
        // More points never means a lower tier.
        Tier previous = Tier.values()[0];
        for (long p = 0; p <= 420_000_000; p += 997) {
            Tier t = board.tier(p);
            assertTrue(t.compareTo(previous) >= 0, "points " + p);
            previous = t;
        }
    }

}
