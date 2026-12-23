package com.alexander.roller.rarity;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class PointsTest {

    @Test
    void rarestCountsInFullThenEachHalvesTheLast() {
        assertEquals(10_000 + 2_000 + 500, Points.combine(new long[] {10_000, 4_000, 2_000}, 3));
    }

    @Test
    void orderDoesNotMatter() {
        assertEquals(12_500, Points.combine(new long[] {2_000, 10_000, 4_000}, 3));
    }

    @Test
    void onlyTheFirstCountEntriesAreUsed() {
        assertEquals(10_000, Points.combine(new long[] {10_000, 99_999}, 1));
        assertEquals(0, Points.combine(new long[0], 0));
    }

    @Test
    void roundsToTheNearestHundredth() {
        assertEquals(1 + 1, Points.combine(new long[] {1, 1, 1}, 3));    // 1 + 0.5 + 0.25 = 1.75 → 2
    }
}
