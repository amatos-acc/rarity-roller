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
    void growingStepCutoffsAreExact() {
        // The growing-step targets, counted over all 1,000,000,001 rolls (points in hundredths).
        assertEquals(111_863, board.minPoints(Tier.UNCOMMON));   // 1,118.63
        assertEquals(144_633, board.minPoints(Tier.NOTED));   // 1,446.33
        assertEquals(345_489, board.minPoints(Tier.RARE));   // 3,454.89
        assertEquals(532_534, board.minPoints(Tier.REMARKABLE));   // 5,325.34
        assertEquals(2_313_974, board.minPoints(Tier.HEROIC));   // 23,139.74
        assertEquals(4_749_776, board.minPoints(Tier.FABLED));   // 47,497.76
        assertEquals(9_175_569, board.minPoints(Tier.ARCANE));   // 91,755.69
        assertEquals(23_224_088, board.minPoints(Tier.CELESTIAL));   // 232,240.88
        assertEquals(31_963_214, board.minPoints(Tier.RELIC));   // 319,632.14
        assertEquals(114_662_897, board.minPoints(Tier.TITANIC));   // 1,146,628.97
        assertEquals(252_551_335, board.minPoints(Tier.IMMORTAL));   // 2,525,513.35
        assertEquals(32, board.rollsInTier(Tier.IMMORTAL));
        assertEquals(285_883_436, board.minPoints(Tier.MYTHIC));   // 2,858,834.36
        assertEquals(10, board.rollsInTier(Tier.MYTHIC));
        assertEquals(297_071_278, board.minPoints(Tier.TRANSCENDENT)); // 2,970,712.78: -1.62, #6 to #10
        assertEquals(5, board.rollsInTier(Tier.TRANSCENDENT));
        assertEquals(308_307_943, board.minPoints(Tier.INFINITE));   // 3,083,079.43: -343.00, #5
        assertEquals(3, board.rollsInTier(Tier.INFINITE));          // the top five, less Zenith's two
        assertEquals(373_023_441, board.minPoints(Tier.ZENITH));     // 3,730,234.41: -40.00, #2
        assertEquals(2, board.rollsInTier(Tier.ZENITH));            // the top two
        assertEquals(80, board.rollsInTier(Tier.PRIMORDIAL));
        assertEquals(197, board.rollsInTier(Tier.TITANIC));
        assertEquals(471, board.rollsInTier(Tier.LEGENDARY));
    }

    @Test
    void eachStepIsABitBiggerThanTheLast() {
        // Uncommon to Titanic: growing steps, so the low tiers hold only a little fewer rolls than
        // the tier below them (about 1.4 times) and the high ones far fewer (about 2.5 times).
        // Above Titanic the top rolls are too few to split evenly.
        Tier[] tiers = Tier.values();
        double first = 0, previous = 0;
        for (int i = Tier.NOTED.ordinal(); i <= Tier.TITANIC.ordinal(); i++) {
            double ratio = (double) board.rollsInTier(tiers[i - 1]) / board.rollsInTier(tiers[i]);
            assertTrue(ratio > 1.3 && ratio < 2.8, tiers[i].label() + " " + ratio);
            assertTrue(ratio > previous - 0.25, tiers[i].label() + " steps back: " + ratio);   // ties allow small wobbles
            if (first == 0) first = ratio;
            previous = ratio;
        }
        assertTrue(previous > first + 0.8, "the steps grow: " + first + " to " + previous);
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
        assertEquals(28_075, board.minPoints(Tier.OBLIVION));   // 280.75 the lowest score possible
        assertEquals(28, board.rollsInTier(Tier.OBLIVION));
        assertEquals(Tier.OBLIVION, board.tier(28_075));
        // The lowest scores come in big ties, so the rarest bad tiers hold more than their share.
        assertEquals(28_076, board.minPoints(Tier.BLIGHTED));
        assertEquals(570, board.rollsInTier(Tier.BLIGHTED));
        assertEquals(28_693, board.minPoints(Tier.DAMNED));
        assertEquals(1_210, board.rollsInTier(Tier.DAMNED));
        assertEquals(28_740, board.minPoints(Tier.PLAGUED));
        assertEquals(2_596, board.rollsInTier(Tier.PLAGUED));
        assertEquals(28_852, board.minPoints(Tier.WRETCHED));
        assertEquals(7_154, board.rollsInTier(Tier.WRETCHED));
        assertEquals(29_381, board.minPoints(Tier.SHATTERED));
        assertEquals(16_296, board.rollsInTier(Tier.SHATTERED));
        assertEquals(32_285, board.minPoints(Tier.FORSAKEN));
        assertEquals(38_550, board.rollsInTier(Tier.FORSAKEN));
        assertEquals(33_826, board.minPoints(Tier.ABYSSAL));
        assertEquals(35_017, board.minPoints(Tier.CURSED));
        assertEquals(36_582, board.minPoints(Tier.HAUNTED));
        assertEquals(37_964, board.minPoints(Tier.DOOMED));
        assertEquals(38_983, board.minPoints(Tier.GRIM));
        assertEquals(39_965, board.minPoints(Tier.DISMAL));
        assertEquals(42_330, board.minPoints(Tier.BLEAK));
        assertEquals(47_809, board.minPoints(Tier.DUD));
        assertEquals(52_444, board.minPoints(Tier.FLAT));
        assertEquals(55_287, board.minPoints(Tier.WILTED));
        assertEquals(59_329, board.minPoints(Tier.BLAND));
        assertEquals(63_256, board.minPoints(Tier.DULL));
        assertEquals(68_767, board.minPoints(Tier.MEH));
        assertEquals(76_079, board.minPoints(Tier.COMMON));
        assertEquals(43_826_239, board.rollsInTier(Tier.DULL));
        assertEquals(59_869_857, board.rollsInTier(Tier.MEH));
        assertEquals(Tier.SHATTERED, board.tier(32_284));
        assertEquals(Tier.FORSAKEN, board.tier(32_285));
        assertEquals(Tier.DULL, board.tier(68_766));
        assertEquals(Tier.MEH, board.tier(68_767));
        assertEquals(Tier.MEH, board.tier(76_078));
        assertEquals(Tier.COMMON, board.tier(76_079));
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
        assertEquals(20, java.util.Arrays.stream(Tier.values()).filter(Tier::isCategoryTier).count());
        assertEquals(Tier.SCARCE, Tier.forOneIn(131));   // just past Unusual's limit skips Curious
        // Every category tier holds 35 to 70 categories.
        Odds odds = new Odds();
        for (Tier t : Tier.values()) {
            if (!t.isCategoryTier()) continue;
            long n = Categories.ALL.stream().filter(c -> odds.tier(c) == t).count();
            assertTrue(n >= 35 && n <= 70, t.label() + " holds " + n);
        }
    }

    @Test
    void tiersFollowTheCutoffs() {
        assertEquals(Tier.COMMON, board.tier(111_862));   // just below Uncommon
        assertEquals(Tier.UNCOMMON, board.tier(111_863));
        assertEquals(Tier.CELESTIAL, board.tier(31_963_213));
        assertEquals(Tier.RELIC, board.tier(31_963_214));
        assertEquals(Tier.MYTHIC, board.tier(297_071_277));
        assertEquals(Tier.TRANSCENDENT, board.tier(297_071_278));
        assertEquals(Tier.TRANSCENDENT, board.tier(308_307_942));
        assertEquals(Tier.INFINITE, board.tier(308_307_943));
        assertEquals(Tier.INFINITE, board.tier(373_023_440));
        assertEquals(Tier.ZENITH, board.tier(373_023_441));
        assertEquals(Tier.ZENITH, board.tier(416_956_373));   // 0.00, the top roll
        // More points never means a lower tier.
        Tier previous = Tier.values()[0];
        for (long p = 0; p <= 420_000_000; p += 997) {
            Tier t = board.tier(p);
            assertTrue(t.compareTo(previous) >= 0, "points " + p);
            previous = t;
        }
    }

}
