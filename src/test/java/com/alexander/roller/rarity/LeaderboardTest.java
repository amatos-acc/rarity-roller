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
    void rampCutoffsAreExact() {
        // The agreed Ramp split, counted over all 200,000,001 rolls (points in hundredths).
        assertEquals(3_424, board.minPoints(Tier.UNCOMMON));     // 34.24 points
        assertEquals(12_570, board.minPoints(Tier.RARE));        // 125.70
        assertEquals(236_618, board.minPoints(Tier.FABLED));     // 2,366.18
        assertEquals(5_068_222, board.minPoints(Tier.MYTHIC));   // 50,682.22
        assertEquals(4, board.rollsInTier(Tier.MYTHIC));
        assertEquals(9, board.rollsInTier(Tier.PRIMORDIAL));
        assertEquals(53, board.rollsInTier(Tier.LEGENDARY));
    }

    @Test
    void noTierIsEasierThanItsTarget() {
        for (Tier t : Tier.values()) {
            assertTrue(board.oneIn(board.minPoints(t)) >= t.rollOneIn(), t.label());
        }
    }

    @Test
    void tiersFollowTheCutoffs() {
        assertEquals(Tier.COMMON, board.tier(3_423));
        assertEquals(Tier.UNCOMMON, board.tier(3_424));
        assertEquals(Tier.FABLED, board.tier(985_274));
        assertEquals(Tier.RELIC, board.tier(985_275));
        assertEquals(Tier.MYTHIC, board.tier(11_740_944)); // -1.00, the top roll
        // More points never means a lower tier.
        Tier previous = Tier.COMMON;
        for (long p = 0; p <= 12_000_000; p += 37) {
            Tier t = board.tier(p);
            assertTrue(t.compareTo(previous) >= 0, "points " + p);
            previous = t;
        }
    }

}
