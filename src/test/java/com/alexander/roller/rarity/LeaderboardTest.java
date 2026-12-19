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
        assertEquals(3_766, board.minPoints(Tier.UNCOMMON));     // 37.66 points
        assertEquals(12_708, board.minPoints(Tier.RARE));        // 127.08
        assertEquals(21_851, board.minPoints(Tier.REMARKABLE));  // 218.51
        assertEquals(134_628, board.minPoints(Tier.HEROIC));     // 1,346.28
        assertEquals(276_868, board.minPoints(Tier.FABLED));     // 2,768.68
        assertEquals(422_546, board.minPoints(Tier.ARCANE));     // 4,225.46
        assertEquals(705_577, board.minPoints(Tier.CELESTIAL));  // 7,055.77
        assertEquals(1_179_557, board.minPoints(Tier.RELIC));    // 11,795.57
        assertEquals(5_428_946, board.minPoints(Tier.MYTHIC));   // 54,289.46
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
        assertEquals(1_172, board.rollsInTier(Tier.OBLIVION));
        assertEquals(Tier.OBLIVION, board.tier(816));
        assertEquals(817, board.minPoints(Tier.ABYSSAL));
        assertEquals(669, board.rollsInTier(Tier.ABYSSAL));     // everything else up to 8.21
        assertEquals(822, board.minPoints(Tier.CURSED));
        assertEquals(963, board.minPoints(Tier.DOOMED));
        assertEquals(1_104, board.minPoints(Tier.DISMAL));
        assertEquals(1_279, board.minPoints(Tier.BLEAK));
        assertEquals(1_441, board.minPoints(Tier.DUD));
        assertEquals(1_646, board.minPoints(Tier.DRAB));
        assertEquals(1_939, board.minPoints(Tier.DULL));
        assertEquals(2_361, board.minPoints(Tier.COMMON));
        assertEquals(12_906_768, board.rollsInTier(Tier.DULL));
        assertEquals(Tier.ABYSSAL, board.tier(821));
        assertEquals(Tier.CURSED, board.tier(822));
        assertEquals(Tier.DULL, board.tier(2_360));
        assertEquals(Tier.COMMON, board.tier(2_361));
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
        assertEquals(Tier.COMMON, board.tier(3_765));   // just below Uncommon
        assertEquals(Tier.UNCOMMON, board.tier(3_766));
        assertEquals(Tier.CELESTIAL, board.tier(1_179_556));
        assertEquals(Tier.RELIC, board.tier(1_179_557));
        assertEquals(Tier.MYTHIC, board.tier(12_058_400)); // -1.00, the top roll
        // More points never means a lower tier.
        Tier previous = Tier.values()[0];
        for (long p = 0; p <= 12_000_000; p += 37) {
            Tier t = board.tier(p);
            assertTrue(t.compareTo(previous) >= 0, "points " + p);
            previous = t;
        }
    }

}
