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
        assertEquals(1_109, board.minPoints(Tier.UNCOMMON));     // 11.09 points
        assertEquals(6_190, board.minPoints(Tier.RARE));         // 61.90
        assertEquals(11_085, board.minPoints(Tier.REMARKABLE));  // 110.85
        assertEquals(74_417, board.minPoints(Tier.HEROIC));      // 744.17
        assertEquals(125_367, board.minPoints(Tier.FABLED));     // 1,253.67
        assertEquals(215_276, board.minPoints(Tier.ARCANE));     // 2,152.76
        assertEquals(481_499, board.minPoints(Tier.CELESTIAL));  // 4,814.99
        assertEquals(694_359, board.minPoints(Tier.RELIC));      // 6,943.59
        assertEquals(1_519_337, board.minPoints(Tier.MYTHIC));   // 15,193.37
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
        assertEquals(284, board.minPoints(Tier.OBLIVION));   // 2.84, the lowest score possible
        assertEquals(114, board.rollsInTier(Tier.OBLIVION));
        assertEquals(Tier.OBLIVION, board.tier(284));
        assertEquals(285, board.minPoints(Tier.ABYSSAL));
        assertEquals(3_272, board.rollsInTier(Tier.ABYSSAL));
        assertEquals(289, board.minPoints(Tier.CURSED));
        assertEquals(291, board.minPoints(Tier.DOOMED));
        assertEquals(335, board.minPoints(Tier.DISMAL));
        assertEquals(365, board.minPoints(Tier.BLEAK));
        assertEquals(400, board.minPoints(Tier.DUD));
        assertEquals(473, board.minPoints(Tier.DRAB));
        assertEquals(549, board.minPoints(Tier.DULL));
        assertEquals(628, board.minPoints(Tier.COMMON));
        assertEquals(12_797_866, board.rollsInTier(Tier.DULL));
        assertEquals(Tier.ABYSSAL, board.tier(288));
        assertEquals(Tier.CURSED, board.tier(289));
        assertEquals(Tier.DULL, board.tier(627));
        assertEquals(Tier.COMMON, board.tier(628));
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
        assertEquals(Tier.COMMON, board.tier(1_108));   // just below Uncommon
        assertEquals(Tier.UNCOMMON, board.tier(1_109));
        assertEquals(Tier.CELESTIAL, board.tier(694_358));
        assertEquals(Tier.RELIC, board.tier(694_359));
        assertEquals(Tier.MYTHIC, board.tier(1_979_040)); // 0.00, the top roll
        // More points never means a lower tier.
        Tier previous = Tier.values()[0];
        for (long p = 0; p <= 2_000_000; p += 7) {
            Tier t = board.tier(p);
            assertTrue(t.compareTo(previous) >= 0, "points " + p);
            previous = t;
        }
    }

}
