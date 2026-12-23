package com.alexander.roller.rarity;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class PointsTest {

    @Test
    void rarestCountsInFullThenEachHalvesTheLast() {
        // Categories worth 10,000, 4,000 and 2,000 points → 12,500.00 points, in hundredths.
        assertEquals((10_000 + 2_000 + 500) * 100, Points.combine(new long[] {10_000, 4_000, 2_000}, 3));
    }

    @Test
    void orderDoesNotMatter() {
        assertEquals(1_250_000, Points.combine(new long[] {2_000, 10_000, 4_000}, 3));
    }

    @Test
    void onlyTheFirstCountEntriesAreUsed() {
        assertEquals(1_000_000, Points.combine(new long[] {10_000, 99_999}, 1));
        assertEquals(0, Points.combine(new long[0], 0));
    }

    @Test
    void keepsTwoDecimalsAndRoundsTheRest() {
        // 1 + 0.5 + 0.25 = 1.75 points: two decimals keep all of it (175 hundredths).
        assertEquals(175, Points.combine(new long[] {1, 1, 1}, 3));
        // Twenty halvings later the shares are below 0.01 and round away.
        assertEquals(200, Points.combine(new long[] {1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1}, 20));
    }
}
