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
        // The even-step targets, counted over all 200,000,001 rolls (points in hundredths).
        assertEquals(110_818, board.minPoints(Tier.UNCOMMON));       // 1,108.18 points
        assertEquals(618_950, board.minPoints(Tier.RARE));           // 6,189.50
        assertEquals(1_108_418, board.minPoints(Tier.REMARKABLE));   // 11,084.18
        assertEquals(7_441_639, board.minPoints(Tier.HEROIC));       // 74,416.39
        assertEquals(12_536_632, board.minPoints(Tier.FABLED));      // 125,366.32
        assertEquals(21_527_579, board.minPoints(Tier.ARCANE));      // 215,275.79
        assertEquals(48_149_869, board.minPoints(Tier.CELESTIAL));   // 481,498.69
        assertEquals(69_435_925, board.minPoints(Tier.RELIC));       // 694,359.25
        assertEquals(151_933_727, board.minPoints(Tier.MYTHIC));     // 1,519,337.27
        assertEquals(4, board.rollsInTier(Tier.MYTHIC));
        assertEquals(9, board.rollsInTier(Tier.PRIMORDIAL));
        assertEquals(32, board.rollsInTier(Tier.LEGENDARY));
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
        assertEquals(28_435, board.minPoints(Tier.ABYSSAL));
        assertEquals(3_272, board.rollsInTier(Tier.ABYSSAL));
        assertEquals(28_849, board.minPoints(Tier.CURSED));
        assertEquals(29_105, board.minPoints(Tier.DOOMED));
        assertEquals(33_512, board.minPoints(Tier.DISMAL));
        assertEquals(36_509, board.minPoints(Tier.BLEAK));
        assertEquals(39_983, board.minPoints(Tier.DUD));
        assertEquals(47_321, board.minPoints(Tier.DRAB));
        assertEquals(54_930, board.minPoints(Tier.DULL));
        assertEquals(62_849, board.minPoints(Tier.COMMON));
        assertEquals(12_916_630, board.rollsInTier(Tier.DULL));
        assertEquals(Tier.ABYSSAL, board.tier(28_848));
        assertEquals(Tier.CURSED, board.tier(28_849));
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
    void tiersFollowTheCutoffs() {
        assertEquals(Tier.COMMON, board.tier(110_817));   // just below Uncommon
        assertEquals(Tier.UNCOMMON, board.tier(110_818));
        assertEquals(Tier.CELESTIAL, board.tier(69_435_924));
        assertEquals(Tier.RELIC, board.tier(69_435_925));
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
