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
        assertEquals(121_023, board.minPoints(Tier.UNCOMMON));   // 1,210.23
        assertEquals(151_674, board.minPoints(Tier.NOTED));   // 1,516.74
        assertEquals(358_038, board.minPoints(Tier.RARE));   // 3,580.38
        assertEquals(536_313, board.minPoints(Tier.REMARKABLE));   // 5,363.13
        assertEquals(2_328_444, board.minPoints(Tier.HEROIC));   // 23,284.44
        assertEquals(4_792_036, board.minPoints(Tier.FABLED));   // 47,920.36
        assertEquals(9_338_725, board.minPoints(Tier.ARCANE));   // 93,387.25
        assertEquals(23_227_860, board.minPoints(Tier.CELESTIAL));   // 232,278.60
        assertEquals(32_002_620, board.minPoints(Tier.RELIC));   // 320,026.20
        assertEquals(115_014_367, board.minPoints(Tier.TITANIC));   // 1,150,143.67
        assertEquals(252_551_335, board.minPoints(Tier.IMMORTAL));   // 2,525,513.35
        assertEquals(32, board.rollsInTier(Tier.IMMORTAL));
        assertEquals(285_883_436, board.minPoints(Tier.MYTHIC));   // 2,858,834.36
        assertEquals(10, board.rollsInTier(Tier.MYTHIC));
        assertEquals(297_180_292, board.minPoints(Tier.TRANSCENDENT));   // 2,971,802.92
        assertEquals(5, board.rollsInTier(Tier.TRANSCENDENT));
        assertEquals(308_307_943, board.minPoints(Tier.INFINITE));   // 3,083,079.43
        assertEquals(3, board.rollsInTier(Tier.INFINITE));          // the top five, less Zenith's two
        assertEquals(373_023_441, board.minPoints(Tier.ZENITH));   // 3,730,234.41
        assertEquals(2, board.rollsInTier(Tier.ZENITH));            // the top two
        assertEquals(80, board.rollsInTier(Tier.PRIMORDIAL));
        assertEquals(198, board.rollsInTier(Tier.TITANIC));
        assertEquals(470, board.rollsInTier(Tier.LEGENDARY));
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
        assertEquals(28_478, board.minPoints(Tier.OBLIVION));   // 284.78
        assertEquals(2, board.rollsInTier(Tier.OBLIVION));
        assertEquals(Tier.OBLIVION, board.tier(28_478));
        // The lowest scores come in big ties, so the rarest bad tiers hold more than their share.
        assertEquals(28_479, board.minPoints(Tier.BLIGHTED));
        assertEquals(554, board.rollsInTier(Tier.BLIGHTED));
        assertEquals(28_896, board.minPoints(Tier.DAMNED));
        assertEquals(1_278, board.rollsInTier(Tier.DAMNED));
        assertEquals(29_370, board.minPoints(Tier.PLAGUED));
        assertEquals(2_890, board.rollsInTier(Tier.PLAGUED));
        assertEquals(32_326, board.minPoints(Tier.WRETCHED));
        assertEquals(7_086, board.rollsInTier(Tier.WRETCHED));
        assertEquals(34_370, board.minPoints(Tier.SHATTERED));
        assertEquals(16_814, board.rollsInTier(Tier.SHATTERED));
        assertEquals(35_284, board.minPoints(Tier.FORSAKEN));
        assertEquals(37_778, board.rollsInTier(Tier.FORSAKEN));
        assertEquals(37_212, board.minPoints(Tier.ABYSSAL));
        assertEquals(38_258, board.minPoints(Tier.CURSED));
        assertEquals(39_179, board.minPoints(Tier.HAUNTED));
        assertEquals(39_957, board.minPoints(Tier.DOOMED));
        assertEquals(41_942, board.minPoints(Tier.GRIM));
        assertEquals(45_852, board.minPoints(Tier.DISMAL));
        assertEquals(52_033, board.minPoints(Tier.BLEAK));
        assertEquals(54_690, board.minPoints(Tier.DUD));
        assertEquals(58_499, board.minPoints(Tier.FLAT));
        assertEquals(61_846, board.minPoints(Tier.WILTED));
        assertEquals(65_873, board.minPoints(Tier.BLAND));
        assertEquals(71_378, board.minPoints(Tier.DULL));
        assertEquals(78_103, board.minPoints(Tier.MEH));
        assertEquals(84_586, board.minPoints(Tier.COMMON));
        assertEquals(43_826_707, board.rollsInTier(Tier.DULL));
        assertEquals(59_867_246, board.rollsInTier(Tier.MEH));
        assertEquals(Tier.SHATTERED, board.tier(35_283));
        assertEquals(Tier.FORSAKEN, board.tier(35_284));
        assertEquals(Tier.DULL, board.tier(78_102));
        assertEquals(Tier.MEH, board.tier(78_103));
        assertEquals(Tier.MEH, board.tier(84_585));
        assertEquals(Tier.COMMON, board.tier(84_586));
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
        assertEquals(Tier.COMMON, board.tier(121_022));   // just below Uncommon
        assertEquals(Tier.UNCOMMON, board.tier(121_023));
        assertEquals(Tier.CELESTIAL, board.tier(32_002_619));
        assertEquals(Tier.RELIC, board.tier(32_002_620));
        assertEquals(Tier.MYTHIC, board.tier(297_180_291));
        assertEquals(Tier.TRANSCENDENT, board.tier(297_180_292));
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
