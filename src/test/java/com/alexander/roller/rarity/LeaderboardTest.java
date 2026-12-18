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
        // The agreed Ramp split, counted over all 200,000,001 rolls.
        assertEquals(20, board.minPoints(Tier.UNCOMMON));
        assertEquals(67, board.minPoints(Tier.RARE));
        assertEquals(1_166, board.minPoints(Tier.FABLED));
        assertEquals(48_778, board.minPoints(Tier.MYTHIC));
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
        assertEquals(Tier.COMMON, board.tier(19));
        assertEquals(Tier.UNCOMMON, board.tier(20));
        assertEquals(Tier.FABLED, board.tier(7_683));
        assertEquals(Tier.RELIC, board.tier(7_684));
        assertEquals(Tier.MYTHIC, board.tier(82_662));
        // More points never means a lower tier.
        Tier previous = Tier.COMMON;
        for (long p = 0; p <= 90_000; p += 7) {
            Tier t = board.tier(p);
            assertTrue(t.compareTo(previous) >= 0, "points " + p);
            previous = t;
        }
    }
}
