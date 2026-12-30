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
        assertEquals(108_557, board.minPoints(Tier.UNCOMMON));       // 1,085.57 points
        assertEquals(141_342, board.minPoints(Tier.NOTED));          // 1,413.42
        assertEquals(338_643, board.minPoints(Tier.RARE));           // 3,386.43
        assertEquals(531_600, board.minPoints(Tier.REMARKABLE));     // 5,316.00
        assertEquals(2_313_897, board.minPoints(Tier.HEROIC));       // 23,138.97
        assertEquals(4_749_772, board.minPoints(Tier.FABLED));       // 47,497.72
        assertEquals(9_174_838, board.minPoints(Tier.ARCANE));       // 91,748.38
        assertEquals(23_224_088, board.minPoints(Tier.CELESTIAL));   // 232,240.88
        assertEquals(31_963_214, board.minPoints(Tier.RELIC));       // 319,632.14
        assertEquals(114_662_897, board.minPoints(Tier.TITANIC));    // 1,146,628.97
        assertEquals(252_551_335, board.minPoints(Tier.IMMORTAL));   // 2,525,513.35
        assertEquals(32, board.rollsInTier(Tier.IMMORTAL));
        assertEquals(285_883_436, board.minPoints(Tier.MYTHIC));     // 2,858,834.36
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
        assertEquals(646, board.rollsInTier(Tier.BLIGHTED));
        assertEquals(28_693, board.minPoints(Tier.DAMNED));
        assertEquals(1_168, board.rollsInTier(Tier.DAMNED));
        assertEquals(28_734, board.minPoints(Tier.PLAGUED));
        assertEquals(2_746, board.rollsInTier(Tier.PLAGUED));
        assertEquals(28_847, board.minPoints(Tier.WRETCHED));
        assertEquals(6_922, board.rollsInTier(Tier.WRETCHED));
        assertEquals(28_948, board.minPoints(Tier.SHATTERED));
        assertEquals(17_094, board.rollsInTier(Tier.SHATTERED));
        assertEquals(30_533, board.minPoints(Tier.FORSAKEN));
        assertEquals(38_050, board.rollsInTier(Tier.FORSAKEN));
        assertEquals(33_152, board.minPoints(Tier.ABYSSAL));
        assertEquals(34_764, board.minPoints(Tier.CURSED));
        assertEquals(36_317, board.minPoints(Tier.HAUNTED));
        assertEquals(37_540, board.minPoints(Tier.DOOMED));
        assertEquals(38_714, board.minPoints(Tier.GRIM));
        assertEquals(39_599, board.minPoints(Tier.DISMAL));
        assertEquals(41_343, board.minPoints(Tier.BLEAK));
        assertEquals(44_475, board.minPoints(Tier.DUD));
        assertEquals(51_362, board.minPoints(Tier.FLAT));
        assertEquals(53_737, board.minPoints(Tier.WILTED));
        assertEquals(57_341, board.minPoints(Tier.BLAND));
        assertEquals(61_054, board.minPoints(Tier.DULL));
        assertEquals(65_533, board.minPoints(Tier.MEH));
        assertEquals(73_323, board.minPoints(Tier.COMMON));
        assertEquals(43_821_969, board.rollsInTier(Tier.DULL));
        assertEquals(59_871_742, board.rollsInTier(Tier.MEH));
        assertEquals(Tier.SHATTERED, board.tier(30_532));
        assertEquals(Tier.FORSAKEN, board.tier(30_533));
        assertEquals(Tier.DULL, board.tier(65_532));
        assertEquals(Tier.MEH, board.tier(65_533));
        assertEquals(Tier.MEH, board.tier(73_322));
        assertEquals(Tier.COMMON, board.tier(73_323));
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
        assertEquals(Tier.COMMON, board.tier(108_556));   // just below Uncommon
        assertEquals(Tier.UNCOMMON, board.tier(108_557));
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
