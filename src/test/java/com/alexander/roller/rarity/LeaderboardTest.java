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
        assertEquals(3_463, board.minPoints(Tier.UNCOMMON));     // 34.63 points
        assertEquals(13_576, board.minPoints(Tier.RARE));        // 135.76
        assertEquals(317_899, board.minPoints(Tier.FABLED));     // 3,178.99
        assertEquals(5_260_980, board.minPoints(Tier.MYTHIC));   // 52,609.80
        assertEquals(4, board.rollsInTier(Tier.MYTHIC));
        assertEquals(9, board.rollsInTier(Tier.PRIMORDIAL));
        assertEquals(53, board.rollsInTier(Tier.LEGENDARY));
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
        assertEquals(816, board.minPoints(Tier.OBLIVION));   // 8.16, the lowest score possible
        assertEquals(1_438, board.rollsInTier(Tier.OBLIVION));
        assertEquals(Tier.OBLIVION, board.tier(816));
        assertEquals(817, board.minPoints(Tier.ABYSSAL));
        assertEquals(808, board.rollsInTier(Tier.ABYSSAL));     // everything else up to 8.21
        assertEquals(822, board.minPoints(Tier.CURSED));
        assertEquals(1_001, board.minPoints(Tier.DISMAL));
        assertEquals(1_273, board.minPoints(Tier.DUD));
        assertEquals(1_629, board.minPoints(Tier.DULL));
        assertEquals(2_286, board.minPoints(Tier.COMMON));
        assertEquals(17_964_361, board.rollsInTier(Tier.DULL));
        assertEquals(Tier.ABYSSAL, board.tier(821));
        assertEquals(Tier.CURSED, board.tier(822));
        assertEquals(Tier.DULL, board.tier(2_285));
        assertEquals(Tier.COMMON, board.tier(2_286));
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
        assertEquals(Tier.COMMON, board.tier(3_462));
        assertEquals(Tier.UNCOMMON, board.tier(3_463));
        assertEquals(Tier.FABLED, board.tier(1_027_712));
        assertEquals(Tier.RELIC, board.tier(1_027_713));
        assertEquals(Tier.MYTHIC, board.tier(11_906_345)); // -1.00, the top roll
        // More points never means a lower tier.
        Tier previous = Tier.values()[0];
        for (long p = 0; p <= 12_000_000; p += 37) {
            Tier t = board.tier(p);
            assertTrue(t.compareTo(previous) >= 0, "points " + p);
            previous = t;
        }
    }

}
