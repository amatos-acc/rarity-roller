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
        assertEquals(4_415, board.minPoints(Tier.UNCOMMON));     // 44.15 points
        assertEquals(15_934, board.minPoints(Tier.RARE));        // 159.34
        assertEquals(26_753, board.minPoints(Tier.REMARKABLE));  // 267.53
        assertEquals(164_860, board.minPoints(Tier.HEROIC));     // 1,648.60
        assertEquals(329_892, board.minPoints(Tier.FABLED));     // 3,298.92
        assertEquals(542_108, board.minPoints(Tier.ARCANE));     // 5,421.08
        assertEquals(847_879, board.minPoints(Tier.CELESTIAL));  // 8,478.79
        assertEquals(1_388_876, board.minPoints(Tier.RELIC));    // 13,888.76
        assertEquals(6_197_774, board.minPoints(Tier.MYTHIC));   // 61,977.74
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
        assertEquals(816, board.minPoints(Tier.OBLIVION));   // 8.16, the lowest score possible
        assertEquals(211, board.rollsInTier(Tier.OBLIVION));
        assertEquals(Tier.OBLIVION, board.tier(816));
        assertEquals(817, board.minPoints(Tier.ABYSSAL));
        assertEquals(3_221, board.rollsInTier(Tier.ABYSSAL));
        assertEquals(1_020, board.minPoints(Tier.CURSED));
        assertEquals(1_135, board.minPoints(Tier.DOOMED));
        assertEquals(1_291, board.minPoints(Tier.DISMAL));
        assertEquals(1_462, board.minPoints(Tier.BLEAK));
        assertEquals(1_665, board.minPoints(Tier.DUD));
        assertEquals(1_919, board.minPoints(Tier.DRAB));
        assertEquals(2_261, board.minPoints(Tier.DULL));
        assertEquals(2_768, board.minPoints(Tier.COMMON));
        assertEquals(12_899_276, board.rollsInTier(Tier.DULL));
        assertEquals(Tier.ABYSSAL, board.tier(1_019));
        assertEquals(Tier.CURSED, board.tier(1_020));
        assertEquals(Tier.DULL, board.tier(2_767));
        assertEquals(Tier.COMMON, board.tier(2_768));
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
        assertEquals(Tier.COMMON, board.tier(4_414));   // just below Uncommon
        assertEquals(Tier.UNCOMMON, board.tier(4_415));
        assertEquals(Tier.CELESTIAL, board.tier(1_388_875));
        assertEquals(Tier.RELIC, board.tier(1_388_876));
        assertEquals(Tier.MYTHIC, board.tier(12_937_414)); // -1.00, the top roll
        // More points never means a lower tier.
        Tier previous = Tier.values()[0];
        for (long p = 0; p <= 12_000_000; p += 37) {
            Tier t = board.tier(p);
            assertTrue(t.compareTo(previous) >= 0, "points " + p);
            previous = t;
        }
    }

}
