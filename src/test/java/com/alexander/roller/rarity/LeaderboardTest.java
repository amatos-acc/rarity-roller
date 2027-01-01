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
        // The growing-step targets, counted over all 400,000,001 rolls (points in hundredths).
        assertEquals(122_256, board.minPoints(Tier.UNCOMMON));   // 1,222.56
        assertEquals(154_286, board.minPoints(Tier.NOTED));   // 1,542.86
        assertEquals(370_551, board.minPoints(Tier.RARE));   // 3,705.51
        assertEquals(563_420, board.minPoints(Tier.REMARKABLE));   // 5,634.20
        assertEquals(2_279_357, board.minPoints(Tier.HEROIC));   // 22,793.57
        assertEquals(5_154_753, board.minPoints(Tier.FABLED));   // 51,547.53
        assertEquals(10_902_233, board.minPoints(Tier.ARCANE));   // 109,022.33
        assertEquals(20_638_269, board.minPoints(Tier.CELESTIAL));   // 206,382.69
        assertEquals(33_203_237, board.minPoints(Tier.RELIC));   // 332,032.37
        assertEquals(98_447_946, board.minPoints(Tier.TITANIC));   // 984,479.46
        assertEquals(166_831_118, board.minPoints(Tier.IMMORTAL));   // 1,668,311.18
        assertEquals(20, board.rollsInTier(Tier.IMMORTAL));
        assertEquals(184_683_056, board.minPoints(Tier.MYTHIC));   // 1,846,830.56
        assertEquals(10, board.rollsInTier(Tier.MYTHIC));
        assertEquals(194_104_371, board.minPoints(Tier.TRANSCENDENT));   // 1,941,043.71
        assertEquals(5, board.rollsInTier(Tier.TRANSCENDENT));
        assertEquals(201_109_309, board.minPoints(Tier.INFINITE));   // 2,011,093.09
        assertEquals(3, board.rollsInTier(Tier.INFINITE));          // the top five, less Zenith's two
        assertEquals(235_961_078, board.minPoints(Tier.ZENITH));   // 2,359,610.78
        assertEquals(2, board.rollsInTier(Tier.ZENITH));            // the top two
        assertEquals(40, board.rollsInTier(Tier.PRIMORDIAL));
        assertEquals(68, board.rollsInTier(Tier.TITANIC));
        assertEquals(172, board.rollsInTier(Tier.LEGENDARY));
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
        assertEquals(28_944, board.minPoints(Tier.OBLIVION));   // 289.44
        assertEquals(10, board.rollsInTier(Tier.OBLIVION));
        assertEquals(Tier.OBLIVION, board.tier(28_944));
        // The lowest scores come in big ties, so the rarest bad tiers hold more than their share.
        assertEquals(28_945, board.minPoints(Tier.BLIGHTED));
        assertEquals(266, board.rollsInTier(Tier.BLIGHTED));
        assertEquals(29_277, board.minPoints(Tier.DAMNED));
        assertEquals(460, board.rollsInTier(Tier.DAMNED));
        assertEquals(29_377, board.minPoints(Tier.PLAGUED));
        assertEquals(1_164, board.rollsInTier(Tier.PLAGUED));
        assertEquals(31_877, board.minPoints(Tier.WRETCHED));
        assertEquals(2_831, board.rollsInTier(Tier.WRETCHED));
        assertEquals(34_587, board.minPoints(Tier.SHATTERED));
        assertEquals(6_705, board.rollsInTier(Tier.SHATTERED));
        assertEquals(35_278, board.minPoints(Tier.FORSAKEN));
        assertEquals(15_189, board.rollsInTier(Tier.FORSAKEN));
        assertEquals(37_339, board.minPoints(Tier.ABYSSAL));
        assertEquals(38_400, board.minPoints(Tier.CURSED));
        assertEquals(39_334, board.minPoints(Tier.HAUNTED));
        assertEquals(40_623, board.minPoints(Tier.DOOMED));
        assertEquals(43_377, board.minPoints(Tier.GRIM));
        assertEquals(49_361, board.minPoints(Tier.DISMAL));
        assertEquals(52_877, board.minPoints(Tier.BLEAK));
        assertEquals(55_846, board.minPoints(Tier.DUD));
        assertEquals(59_523, board.minPoints(Tier.FLAT));
        assertEquals(63_017, board.minPoints(Tier.WILTED));
        assertEquals(67_421, board.minPoints(Tier.BLAND));
        assertEquals(73_568, board.minPoints(Tier.DULL));
        assertEquals(81_158, board.minPoints(Tier.MEH));
        assertEquals(87_820, board.minPoints(Tier.COMMON));
        assertEquals(17_528_855, board.rollsInTier(Tier.DULL));
        assertEquals(23_945_887, board.rollsInTier(Tier.MEH));
        assertEquals(Tier.SHATTERED, board.tier(35_277));
        assertEquals(Tier.FORSAKEN, board.tier(35_278));
        assertEquals(Tier.DULL, board.tier(81_157));
        assertEquals(Tier.MEH, board.tier(81_158));
        assertEquals(Tier.MEH, board.tier(87_819));
        assertEquals(Tier.COMMON, board.tier(87_820));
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
        assertEquals(Tier.COMMON, board.tier(122_255));   // just below Uncommon
        assertEquals(Tier.UNCOMMON, board.tier(122_256));
        assertEquals(Tier.CELESTIAL, board.tier(33_203_236));
        assertEquals(Tier.RELIC, board.tier(33_203_237));
        assertEquals(Tier.MYTHIC, board.tier(194_104_370));
        assertEquals(Tier.TRANSCENDENT, board.tier(194_104_371));
        assertEquals(Tier.TRANSCENDENT, board.tier(201_109_308));
        assertEquals(Tier.INFINITE, board.tier(201_109_309));
        assertEquals(Tier.INFINITE, board.tier(235_961_077));
        assertEquals(Tier.ZENITH, board.tier(235_961_078));
        assertEquals(Tier.ZENITH, board.tier(265_329_501));   // 0.00, the top roll
        // More points never means a lower tier.
        Tier previous = Tier.values()[0];
        for (long p = 0; p <= 420_000_000; p += 997) {
            Tier t = board.tier(p);
            assertTrue(t.compareTo(previous) >= 0, "points " + p);
            previous = t;
        }
    }

}
