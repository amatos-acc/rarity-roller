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
        assertEquals(2_521, board.minPoints(Tier.UNCOMMON));     // 25.21 points
        assertEquals(8_678, board.minPoints(Tier.RARE));         // 86.78
        assertEquals(129_421, board.minPoints(Tier.FABLED));     // 1,294.21
        assertEquals(4_890_708, board.minPoints(Tier.MYTHIC));   // 48,907.08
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
        assertEquals(Tier.COMMON, board.tier(2_520));
        assertEquals(Tier.UNCOMMON, board.tier(2_521));
        assertEquals(Tier.FABLED, board.tier(801_177));
        assertEquals(Tier.RELIC, board.tier(801_178));
        assertEquals(Tier.MYTHIC, board.tier(8_266_383)); // 0.00, the top roll
        // More points never means a lower tier.
        Tier previous = Tier.COMMON;
        for (long p = 0; p <= 9_000_000; p += 37) {
            Tier t = board.tier(p);
            assertTrue(t.compareTo(previous) >= 0, "points " + p);
            previous = t;
        }
    }

}
