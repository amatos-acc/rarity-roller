package com.alexander.roller.rarity;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class PointsTest {

    @Test
    void rarestCountsInFullThenEachHalvesTheLast() {
        // Category points in hundredths (100.00, 40.00, 20.00) → 125.0000 points in ten-thousandths.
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
    void keepsFourDecimalsAndRoundsTheRest() {
        // 0.01 + 0.005 + 0.0025 = 0.0175 points: four decimals keep all of it (175 ten-thousandths).
        assertEquals(175, Points.combine(new long[] {1, 1, 1}, 3));
        // Twenty halvings later the shares are below 0.0001 and round away.
        assertEquals(200, Points.combine(new long[] {1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1}, 20));
    }
}
