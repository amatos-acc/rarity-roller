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
        assertEquals(4_402, board.minPoints(Tier.UNCOMMON));     // 44.02 points
        assertEquals(15_145, board.minPoints(Tier.RARE));        // 151.45
        assertEquals(25_554, board.minPoints(Tier.REMARKABLE));  // 255.54
        assertEquals(162_162, board.minPoints(Tier.HEROIC));     // 1,621.62
        assertEquals(325_773, board.minPoints(Tier.FABLED));     // 3,257.73
        assertEquals(530_001, board.minPoints(Tier.ARCANE));     // 5,300.01
        assertEquals(821_664, board.minPoints(Tier.CELESTIAL));  // 8,216.64
        assertEquals(1_338_890, board.minPoints(Tier.RELIC));    // 13,388.90
        assertEquals(6_043_471, board.minPoints(Tier.MYTHIC));   // 60,434.71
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
        assertEquals(3_227, board.rollsInTier(Tier.ABYSSAL));
        assertEquals(1_020, board.minPoints(Tier.CURSED));
        assertEquals(1_135, board.minPoints(Tier.DOOMED));
        assertEquals(1_290, board.minPoints(Tier.DISMAL));
        assertEquals(1_462, board.minPoints(Tier.BLEAK));
        assertEquals(1_664, board.minPoints(Tier.DUD));
        assertEquals(1_918, board.minPoints(Tier.DRAB));
        assertEquals(2_260, board.minPoints(Tier.DULL));
        assertEquals(2_766, board.minPoints(Tier.COMMON));
        assertEquals(12_901_684, board.rollsInTier(Tier.DULL));
        assertEquals(Tier.ABYSSAL, board.tier(1_019));
        assertEquals(Tier.CURSED, board.tier(1_020));
        assertEquals(Tier.DULL, board.tier(2_765));
        assertEquals(Tier.COMMON, board.tier(2_766));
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
        assertEquals(Tier.COMMON, board.tier(4_401));   // just below Uncommon
        assertEquals(Tier.UNCOMMON, board.tier(4_402));
        assertEquals(Tier.CELESTIAL, board.tier(1_338_889));
        assertEquals(Tier.RELIC, board.tier(1_338_890));
        assertEquals(Tier.MYTHIC, board.tier(12_783_111)); // -1.00, the top roll
        // More points never means a lower tier.
        Tier previous = Tier.values()[0];
        for (long p = 0; p <= 12_000_000; p += 37) {
            Tier t = board.tier(p);
            assertTrue(t.compareTo(previous) >= 0, "points " + p);
            previous = t;
        }
    }

}
