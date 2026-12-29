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
        assertEquals(108_358, board.minPoints(Tier.UNCOMMON));       // 1,083.58 points
        assertEquals(155_718, board.minPoints(Tier.NOTABLE));        // 1,557.18
        assertEquals(521_134, board.minPoints(Tier.RARE));           // 5,211.34
        assertEquals(1_141_070, board.minPoints(Tier.REMARKABLE));   // 11,410.70
        assertEquals(5_931_460, board.minPoints(Tier.HEROIC));       // 59,314.60
        assertEquals(11_973_976, board.minPoints(Tier.FABLED));      // 119,739.76
        assertEquals(24_905_328, board.minPoints(Tier.ARCANE));      // 249,053.28
        assertEquals(45_067_663, board.minPoints(Tier.CELESTIAL));   // 450,676.63
        assertEquals(66_423_769, board.minPoints(Tier.RELIC));       // 664,237.69
        assertEquals(168_519_052, board.minPoints(Tier.TITANIC));    // 1,685,190.52
        assertEquals(284_519_483, board.minPoints(Tier.MYTHIC));     // 2,845,194.83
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
        assertEquals(28_075, board.minPoints(Tier.OBLIVION));   // 280.75, the lowest score possible
        assertEquals(28, board.rollsInTier(Tier.OBLIVION));
        assertEquals(Tier.OBLIVION, board.tier(28_075));
        assertEquals(28_076, board.minPoints(Tier.FORSAKEN));
        assertEquals(11_042, board.rollsInTier(Tier.FORSAKEN));
        assertEquals(28_936, board.minPoints(Tier.ABYSSAL));
        assertEquals(10_762, board.rollsInTier(Tier.ABYSSAL));
        assertEquals(29_533, board.minPoints(Tier.CURSED));
        assertEquals(32_324, board.minPoints(Tier.HAUNTED));
        assertEquals(33_802, board.minPoints(Tier.DOOMED));
        assertEquals(34_862, board.minPoints(Tier.GRIM));
        assertEquals(36_416, board.minPoints(Tier.DISMAL));
        assertEquals(37_567, board.minPoints(Tier.GLOOMY));
        assertEquals(38_726, board.minPoints(Tier.BLEAK));
        assertEquals(39_623, board.minPoints(Tier.DUD));
        assertEquals(41_646, board.minPoints(Tier.FLAT));
        assertEquals(46_873, board.minPoints(Tier.DRAB));
        assertEquals(52_689, board.minPoints(Tier.BLAND));
        assertEquals(56_805, board.minPoints(Tier.DULL));
        assertEquals(62_403, board.minPoints(Tier.COMMON));
        assertEquals(45_446_343, board.rollsInTier(Tier.DULL));
        assertEquals(Tier.FORSAKEN, board.tier(28_935));
        assertEquals(Tier.ABYSSAL, board.tier(28_936));
        assertEquals(Tier.DULL, board.tier(62_402));
        assertEquals(Tier.COMMON, board.tier(62_403));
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
        assertEquals(Tier.COMMON, board.tier(108_357));   // just below Uncommon
        assertEquals(Tier.UNCOMMON, board.tier(108_358));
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
