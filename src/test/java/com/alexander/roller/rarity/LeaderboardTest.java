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
        // The 2x targets, counted over all 200,000,001 rolls (points in hundredths).
        assertEquals(110_818, board.minPoints(Tier.UNCOMMON));       // 1,108.18 points
        assertEquals(157_611, board.minPoints(Tier.NOTABLE));        // 1,576.11
        assertEquals(545_683, board.minPoints(Tier.RARE));           // 5,456.83
        assertEquals(1_104_915, board.minPoints(Tier.REMARKABLE));   // 11,049.15
        assertEquals(6_227_179, board.minPoints(Tier.HEROIC));       // 62,271.79
        assertEquals(12_409_193, board.minPoints(Tier.FABLED));      // 124,091.93
        assertEquals(23_329_095, board.minPoints(Tier.ARCANE));      // 233,290.95
        assertEquals(50_789_094, board.minPoints(Tier.CELESTIAL));   // 507,890.94
        assertEquals(62_224_217, board.minPoints(Tier.RELIC));       // 622,242.17
        assertEquals(129_248_581, board.minPoints(Tier.TITANIC));    // 1,292,485.81
        assertEquals(151_933_727, board.minPoints(Tier.MYTHIC));     // 1,519,337.27
        assertEquals(4, board.rollsInTier(Tier.MYTHIC));
        assertEquals(7, board.rollsInTier(Tier.PRIMORDIAL));
        assertEquals(12, board.rollsInTier(Tier.TITANIC));
        assertEquals(24, board.rollsInTier(Tier.LEGENDARY));
    }

    @Test
    void eachTierHoldsAboutHalfTheOneBelow() {
        // Uncommon to Primordial: each tier is twice as rare, so it holds about half as many rolls.
        Tier[] tiers = Tier.values();
        for (int i = Tier.NOTABLE.ordinal(); i <= Tier.PRIMORDIAL.ordinal(); i++) {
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
        assertEquals(28_434, board.minPoints(Tier.OBLIVION));   // 284.34, the lowest score possible
        assertEquals(114, board.rollsInTier(Tier.OBLIVION));
        assertEquals(Tier.OBLIVION, board.tier(28_434));
        assertEquals(28_435, board.minPoints(Tier.FORSAKEN));
        assertEquals(1_714, board.rollsInTier(Tier.FORSAKEN));
        assertEquals(28_831, board.minPoints(Tier.ABYSSAL));
        assertEquals(2_299, board.rollsInTier(Tier.ABYSSAL));
        assertEquals(28_891, board.minPoints(Tier.CURSED));
        assertEquals(29_013, board.minPoints(Tier.HAUNTED));
        assertEquals(29_289, board.minPoints(Tier.DOOMED));
        assertEquals(33_024, board.minPoints(Tier.GRIM));
        assertEquals(34_591, board.minPoints(Tier.DISMAL));
        assertEquals(36_720, board.minPoints(Tier.GLOOMY));
        assertEquals(37_881, board.minPoints(Tier.BLEAK));
        assertEquals(41_479, board.minPoints(Tier.DUD));
        assertEquals(45_308, board.minPoints(Tier.FLAT));
        assertEquals(50_190, board.minPoints(Tier.DRAB));
        assertEquals(54_087, board.minPoints(Tier.BLAND));
        assertEquals(58_099, board.minPoints(Tier.DULL));
        assertEquals(62_849, board.minPoints(Tier.COMMON));
        assertEquals(9_088_650, board.rollsInTier(Tier.DULL));
        assertEquals(Tier.FORSAKEN, board.tier(28_830));
        assertEquals(Tier.ABYSSAL, board.tier(28_831));
        assertEquals(Tier.DULL, board.tier(62_848));
        assertEquals(Tier.COMMON, board.tier(62_849));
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
        assertEquals(Tier.UNUSUAL, Tier.forOneIn(31));   // just past Uncommon's limit skips Notable
    }

    @Test
    void tiersFollowTheCutoffs() {
        assertEquals(Tier.COMMON, board.tier(110_817));   // just below Uncommon
        assertEquals(Tier.UNCOMMON, board.tier(110_818));
        assertEquals(Tier.CELESTIAL, board.tier(62_224_216));
        assertEquals(Tier.RELIC, board.tier(62_224_217));
        assertEquals(Tier.MYTHIC, board.tier(197_903_999)); // 0.00, the top roll
        // More points never means a lower tier.
        Tier previous = Tier.values()[0];
        for (long p = 0; p <= 200_000_000; p += 997) {
            Tier t = board.tier(p);
            assertTrue(t.compareTo(previous) >= 0, "points " + p);
            previous = t;
        }
    }

}
