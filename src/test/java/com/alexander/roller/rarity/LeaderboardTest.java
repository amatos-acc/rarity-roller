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
        assertEquals(115_628, board.minPoints(Tier.UNCOMMON));   // 1,156.28
        assertEquals(147_634, board.minPoints(Tier.NOTED));   // 1,476.34
        assertEquals(354_301, board.minPoints(Tier.RARE));   // 3,543.01
        assertEquals(535_160, board.minPoints(Tier.REMARKABLE));   // 5,351.60
        assertEquals(2_322_659, board.minPoints(Tier.HEROIC));   // 23,226.59
        assertEquals(4_781_524, board.minPoints(Tier.FABLED));   // 47,815.24
        assertEquals(9_338_725, board.minPoints(Tier.ARCANE));   // 93,387.25
        assertEquals(23_227_860, board.minPoints(Tier.CELESTIAL));   // 232,278.60
        assertEquals(32_002_620, board.minPoints(Tier.RELIC));   // 320,026.20
        assertEquals(115_010_599, board.minPoints(Tier.TITANIC));   // 1,150,105.99
        assertEquals(252_551_335, board.minPoints(Tier.IMMORTAL));   // 2,525,513.35
        assertEquals(32, board.rollsInTier(Tier.IMMORTAL));
        assertEquals(285_883_436, board.minPoints(Tier.MYTHIC));   // 2,858,834.36
        assertEquals(10, board.rollsInTier(Tier.MYTHIC));
        assertEquals(297_180_292, board.minPoints(Tier.TRANSCENDENT)); // 2,971,802.92: -1.62, #6 to #10
        assertEquals(5, board.rollsInTier(Tier.TRANSCENDENT));
        assertEquals(308_307_943, board.minPoints(Tier.INFINITE));   // 3,083,079.43: -343.00, #5
        assertEquals(3, board.rollsInTier(Tier.INFINITE));          // the top five, less Zenith's two
        assertEquals(373_023_441, board.minPoints(Tier.ZENITH));     // 3,730,234.41: -40.00, #2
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
        assertEquals(28_478, board.minPoints(Tier.OBLIVION));   // 280.75 the lowest score possible
        assertEquals(12, board.rollsInTier(Tier.OBLIVION));
        assertEquals(Tier.OBLIVION, board.tier(28_478));
        // The lowest scores come in big ties, so the rarest bad tiers hold more than their share.
        assertEquals(28_479, board.minPoints(Tier.BLIGHTED));
        assertEquals(560, board.rollsInTier(Tier.BLIGHTED));
        assertEquals(28_847, board.minPoints(Tier.DAMNED));
        assertEquals(1_256, board.rollsInTier(Tier.DAMNED));
        assertEquals(28_922, board.minPoints(Tier.PLAGUED));
        assertEquals(2_912, board.rollsInTier(Tier.PLAGUED));
        assertEquals(29_533, board.minPoints(Tier.WRETCHED));
        assertEquals(7_074, board.rollsInTier(Tier.WRETCHED));
        assertEquals(32_376, board.minPoints(Tier.SHATTERED));
        assertEquals(16_782, board.rollsInTier(Tier.SHATTERED));
        assertEquals(34_734, board.minPoints(Tier.FORSAKEN));
        assertEquals(37_818, board.rollsInTier(Tier.FORSAKEN));
        assertEquals(36_276, board.minPoints(Tier.ABYSSAL));
        assertEquals(37_539, board.minPoints(Tier.CURSED));
        assertEquals(38_717, board.minPoints(Tier.HAUNTED));
        assertEquals(39_512, board.minPoints(Tier.DOOMED));
        assertEquals(40_881, board.minPoints(Tier.GRIM));
        assertEquals(43_240, board.minPoints(Tier.DISMAL));
        assertEquals(50_004, board.minPoints(Tier.BLEAK));
        assertEquals(53_135, board.minPoints(Tier.DUD));
        assertEquals(56_385, board.minPoints(Tier.FLAT));
        assertEquals(60_145, board.minPoints(Tier.WILTED));
        assertEquals(63_632, board.minPoints(Tier.BLAND));
        assertEquals(68_539, board.minPoints(Tier.DULL));
        assertEquals(75_127, board.minPoints(Tier.MEH));
        assertEquals(81_434, board.minPoints(Tier.COMMON));
        assertEquals(43_825_714, board.rollsInTier(Tier.DULL));
        assertEquals(59_859_365, board.rollsInTier(Tier.MEH));
        assertEquals(Tier.SHATTERED, board.tier(34_733));
        assertEquals(Tier.FORSAKEN, board.tier(34_734));
        assertEquals(Tier.DULL, board.tier(75_126));
        assertEquals(Tier.MEH, board.tier(75_127));
        assertEquals(Tier.MEH, board.tier(81_433));
        assertEquals(Tier.COMMON, board.tier(81_434));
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
        assertEquals(Tier.COMMON, board.tier(115_627));   // just below Uncommon
        assertEquals(Tier.UNCOMMON, board.tier(115_628));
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
