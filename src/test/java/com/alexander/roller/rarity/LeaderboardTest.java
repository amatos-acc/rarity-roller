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
        assertEquals(121_256, board.minPoints(Tier.UNCOMMON));   // 1,212.56
        assertEquals(153_889, board.minPoints(Tier.NOTED));   // 1,538.89
        assertEquals(370_344, board.minPoints(Tier.RARE));   // 3,703.44
        assertEquals(562_692, board.minPoints(Tier.REMARKABLE));   // 5,626.92
        assertEquals(2_266_930, board.minPoints(Tier.HEROIC));   // 22,669.30
        assertEquals(5_100_733, board.minPoints(Tier.FABLED));   // 51,007.33
        assertEquals(10_833_604, board.minPoints(Tier.ARCANE));   // 108,336.04
        assertEquals(20_638_269, board.minPoints(Tier.CELESTIAL));   // 206,382.69
        assertEquals(33_172_038, board.minPoints(Tier.RELIC));   // 331,720.38
        assertEquals(104_306_121, board.minPoints(Tier.TITANIC));   // 1,043,061.21
        assertEquals(169_963_914, board.minPoints(Tier.IMMORTAL));   // 1,699,639.14
        assertEquals(16, board.rollsInTier(Tier.IMMORTAL));
        assertEquals(184_683_056, board.minPoints(Tier.MYTHIC));   // 1,846,830.56
        assertEquals(10, board.rollsInTier(Tier.MYTHIC));
        assertEquals(194_104_371, board.minPoints(Tier.TRANSCENDENT));   // 1,941,043.71
        assertEquals(5, board.rollsInTier(Tier.TRANSCENDENT));
        assertEquals(201_109_309, board.minPoints(Tier.INFINITE));   // 2,011,093.09
        assertEquals(3, board.rollsInTier(Tier.INFINITE));          // the top five, less Zenith's two
        assertEquals(235_961_078, board.minPoints(Tier.ZENITH));   // 2,359,610.78
        assertEquals(2, board.rollsInTier(Tier.ZENITH));            // the top two
        assertEquals(17, board.rollsInTier(Tier.PRIMORDIAL));
        assertEquals(78, board.rollsInTier(Tier.TITANIC));
        assertEquals(189, board.rollsInTier(Tier.LEGENDARY));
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
        assertEquals(12, board.rollsInTier(Tier.OBLIVION));
        assertEquals(Tier.OBLIVION, board.tier(28_944));
        // The lowest scores come in big ties, so the rarest bad tiers hold more than their share.
        assertEquals(28_945, board.minPoints(Tier.BLIGHTED));
        assertEquals(128, board.rollsInTier(Tier.BLIGHTED));
        assertEquals(29_261, board.minPoints(Tier.DAMNED));
        assertEquals(544, board.rollsInTier(Tier.DAMNED));
        assertEquals(29_337, board.minPoints(Tier.PLAGUED));
        assertEquals(1_160, board.rollsInTier(Tier.PLAGUED));
        assertEquals(29_544, board.minPoints(Tier.WRETCHED));
        assertEquals(2_892, board.rollsInTier(Tier.WRETCHED));
        assertEquals(34_185, board.minPoints(Tier.SHATTERED));
        assertEquals(6_720, board.rollsInTier(Tier.SHATTERED));
        assertEquals(34_844, board.minPoints(Tier.FORSAKEN));
        assertEquals(15_168, board.rollsInTier(Tier.FORSAKEN));
        assertEquals(37_143, board.minPoints(Tier.ABYSSAL));
        assertEquals(38_309, board.minPoints(Tier.CURSED));
        assertEquals(39_210, board.minPoints(Tier.HAUNTED));
        assertEquals(40_373, board.minPoints(Tier.DOOMED));
        assertEquals(43_125, board.minPoints(Tier.GRIM));
        assertEquals(48_994, board.minPoints(Tier.DISMAL));
        assertEquals(52_716, board.minPoints(Tier.BLEAK));
        assertEquals(55_670, board.minPoints(Tier.DUD));
        assertEquals(59_374, board.minPoints(Tier.FLAT));
        assertEquals(62_878, board.minPoints(Tier.WILTED));
        assertEquals(67_234, board.minPoints(Tier.BLAND));
        assertEquals(73_332, board.minPoints(Tier.DULL));
        assertEquals(80_912, board.minPoints(Tier.MEH));
        assertEquals(87_571, board.minPoints(Tier.COMMON));
        assertEquals(17_529_900, board.rollsInTier(Tier.DULL));
        assertEquals(23_945_418, board.rollsInTier(Tier.MEH));
        assertEquals(Tier.SHATTERED, board.tier(34_843));
        assertEquals(Tier.FORSAKEN, board.tier(34_844));
        assertEquals(Tier.DULL, board.tier(80_911));
        assertEquals(Tier.MEH, board.tier(80_912));
        assertEquals(Tier.MEH, board.tier(87_570));
        assertEquals(Tier.COMMON, board.tier(87_571));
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
        assertEquals(Tier.COMMON, board.tier(121_255));   // just below Uncommon
        assertEquals(Tier.UNCOMMON, board.tier(121_256));
        assertEquals(Tier.CELESTIAL, board.tier(33_172_037));
        assertEquals(Tier.RELIC, board.tier(33_172_038));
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
