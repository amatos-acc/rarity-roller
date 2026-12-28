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
        assertEquals(107_974, board.minPoints(Tier.UNCOMMON));       // 1,079.74 points
        assertEquals(156_887, board.minPoints(Tier.NOTABLE));        // 1,568.87
        assertEquals(522_920, board.minPoints(Tier.RARE));           // 5,229.20
        assertEquals(1_133_243, board.minPoints(Tier.REMARKABLE));   // 11,332.43
        assertEquals(5_909_850, board.minPoints(Tier.HEROIC));       // 59,098.50
        assertEquals(11_966_194, board.minPoints(Tier.FABLED));      // 119,661.94
        assertEquals(24_720_128, board.minPoints(Tier.ARCANE));      // 247,201.28
        assertEquals(46_118_961, board.minPoints(Tier.CELESTIAL));   // 461,189.61
        assertEquals(66_423_769, board.minPoints(Tier.RELIC));       // 664,237.69
        assertEquals(168_519_052, board.minPoints(Tier.TITANIC));    // 1,685,190.52
        assertEquals(285_883_436, board.minPoints(Tier.MYTHIC));     // 2,858,834.36
        assertEquals(20, board.rollsInTier(Tier.MYTHIC));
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
        assertEquals(28_391, board.minPoints(Tier.OBLIVION));   // 283.91, the lowest score possible
        assertEquals(114, board.rollsInTier(Tier.OBLIVION));
        assertEquals(Tier.OBLIVION, board.tier(28_391));
        assertEquals(28_392, board.minPoints(Tier.FORSAKEN));
        assertEquals(10_929, board.rollsInTier(Tier.FORSAKEN));
        assertEquals(28_879, board.minPoints(Tier.ABYSSAL));
        assertEquals(9_961, board.rollsInTier(Tier.ABYSSAL));
        assertEquals(28_926, board.minPoints(Tier.CURSED));
        assertEquals(29_513, board.minPoints(Tier.HAUNTED));
        assertEquals(32_331, board.minPoints(Tier.DOOMED));
        assertEquals(33_481, board.minPoints(Tier.GRIM));
        assertEquals(34_882, board.minPoints(Tier.DISMAL));
        assertEquals(36_442, board.minPoints(Tier.GLOOMY));
        assertEquals(37_578, board.minPoints(Tier.BLEAK));
        assertEquals(38_844, board.minPoints(Tier.DUD));
        assertEquals(40_158, board.minPoints(Tier.FLAT));
        assertEquals(44_243, board.minPoints(Tier.DRAB));
        assertEquals(51_654, board.minPoints(Tier.BLAND));
        assertEquals(55_417, board.minPoints(Tier.DULL));
        assertEquals(61_019, board.minPoints(Tier.COMMON));
        assertEquals(45_456_532, board.rollsInTier(Tier.DULL));
        assertEquals(Tier.FORSAKEN, board.tier(28_878));
        assertEquals(Tier.ABYSSAL, board.tier(28_879));
        assertEquals(Tier.DULL, board.tier(61_018));
        assertEquals(Tier.COMMON, board.tier(61_019));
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
        assertEquals(Tier.COMMON, board.tier(107_973));   // just below Uncommon
        assertEquals(Tier.UNCOMMON, board.tier(107_974));
        assertEquals(Tier.CELESTIAL, board.tier(66_423_768));
        assertEquals(Tier.RELIC, board.tier(66_423_769));
        assertEquals(Tier.MYTHIC, board.tier(416_956_373)); // 0.00, the top roll
        // More points never means a lower tier.
        Tier previous = Tier.values()[0];
        for (long p = 0; p <= 420_000_000; p += 997) {
            Tier t = board.tier(p);
            assertTrue(t.compareTo(previous) >= 0, "points " + p);
            previous = t;
        }
    }

}
