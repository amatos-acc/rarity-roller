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
        assertEquals(127_996, board.minPoints(Tier.UNCOMMON));   // 1,279.96
        assertEquals(158_350, board.minPoints(Tier.NOTED));   // 1,583.50
        assertEquals(382_374, board.minPoints(Tier.RARE));   // 3,823.74
        assertEquals(574_574, board.minPoints(Tier.REMARKABLE));   // 5,745.74
        assertEquals(2_288_725, board.minPoints(Tier.HEROIC));   // 22,887.25
        assertEquals(5_206_979, board.minPoints(Tier.FABLED));   // 52,069.79
        assertEquals(11_286_641, board.minPoints(Tier.ARCANE));   // 112,866.41
        assertEquals(21_177_886, board.minPoints(Tier.CELESTIAL));   // 211,778.86
        assertEquals(33_385_085, board.minPoints(Tier.RELIC));   // 333,850.85
        assertEquals(99_368_525, board.minPoints(Tier.TITANIC));   // 993,685.25
        assertEquals(167_966_943, board.minPoints(Tier.IMMORTAL));   // 1,679,669.43
        assertEquals(20, board.rollsInTier(Tier.IMMORTAL));
        assertEquals(184_683_056, board.minPoints(Tier.MYTHIC));   // 1,846,830.56
        assertEquals(10, board.rollsInTier(Tier.MYTHIC));
        assertEquals(194_104_371, board.minPoints(Tier.TRANSCENDENT));   // 1,941,043.71
        assertEquals(5, board.rollsInTier(Tier.TRANSCENDENT));
        assertEquals(201_109_814, board.minPoints(Tier.INFINITE));   // 2,011,098.14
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
        assertEquals(29_145, board.minPoints(Tier.OBLIVION));   // 291.45
        assertEquals(18, board.rollsInTier(Tier.OBLIVION));
        assertEquals(Tier.OBLIVION, board.tier(29_145));
        // The lowest scores come in big ties, so the rarest bad tiers hold more than their share.
        assertEquals(29_146, board.minPoints(Tier.BLIGHTED));
        assertEquals(238, board.rollsInTier(Tier.BLIGHTED));
        assertEquals(29_456, board.minPoints(Tier.DAMNED));
        assertEquals(448, board.rollsInTier(Tier.DAMNED));
        assertEquals(30_885, board.minPoints(Tier.PLAGUED));
        assertEquals(1_200, board.rollsInTier(Tier.PLAGUED));
        assertEquals(34_637, board.minPoints(Tier.WRETCHED));
        assertEquals(2_813, board.rollsInTier(Tier.WRETCHED));
        assertEquals(35_494, board.minPoints(Tier.SHATTERED));
        assertEquals(6_738, board.rollsInTier(Tier.SHATTERED));
        assertEquals(37_205, board.minPoints(Tier.FORSAKEN));
        assertEquals(15_123, board.rollsInTier(Tier.FORSAKEN));
        assertEquals(38_256, board.minPoints(Tier.ABYSSAL));
        assertEquals(39_166, board.minPoints(Tier.CURSED));
        assertEquals(40_190, board.minPoints(Tier.HAUNTED));
        assertEquals(41_927, board.minPoints(Tier.DOOMED));
        assertEquals(45_436, board.minPoints(Tier.GRIM));
        assertEquals(51_656, board.minPoints(Tier.DISMAL));
        assertEquals(54_393, board.minPoints(Tier.BLEAK));
        assertEquals(58_121, board.minPoints(Tier.DUD));
        assertEquals(61_506, board.minPoints(Tier.FLAT));
        assertEquals(65_411, board.minPoints(Tier.WILTED));
        assertEquals(70_623, board.minPoints(Tier.BLAND));
        assertEquals(77_439, board.minPoints(Tier.DULL));
        assertEquals(84_410, board.minPoints(Tier.MEH));
        assertEquals(91_321, board.minPoints(Tier.COMMON));
        assertEquals(17_530_177, board.rollsInTier(Tier.DULL));
        assertEquals(23_944_578, board.rollsInTier(Tier.MEH));
        assertEquals(Tier.SHATTERED, board.tier(37_204));
        assertEquals(Tier.FORSAKEN, board.tier(37_205));
        assertEquals(Tier.DULL, board.tier(84_409));
        assertEquals(Tier.MEH, board.tier(84_410));
        assertEquals(Tier.MEH, board.tier(91_320));
        assertEquals(Tier.COMMON, board.tier(91_321));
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
        assertEquals(Tier.COMMON, board.tier(127_995));   // just below Uncommon
        assertEquals(Tier.UNCOMMON, board.tier(127_996));
        assertEquals(Tier.CELESTIAL, board.tier(33_385_084));
        assertEquals(Tier.RELIC, board.tier(33_385_085));
        assertEquals(Tier.MYTHIC, board.tier(194_104_370));
        assertEquals(Tier.TRANSCENDENT, board.tier(194_104_371));
        assertEquals(Tier.TRANSCENDENT, board.tier(201_109_813));
        assertEquals(Tier.INFINITE, board.tier(201_109_814));
        assertEquals(Tier.INFINITE, board.tier(235_961_077));
        assertEquals(Tier.ZENITH, board.tier(235_961_078));
        assertEquals(Tier.ZENITH, board.tier(265_330_146));   // 0.00, the top roll
        // More points never means a lower tier.
        Tier previous = Tier.values()[0];
        for (long p = 0; p <= 420_000_000; p += 997) {
            Tier t = board.tier(p);
            assertTrue(t.compareTo(previous) >= 0, "points " + p);
            previous = t;
        }
    }

}
