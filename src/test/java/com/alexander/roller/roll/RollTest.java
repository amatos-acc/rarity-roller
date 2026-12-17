package com.alexander.roller.roll;

import static org.junit.jupiter.api.Assertions.*;

import java.util.Random;

import org.junit.jupiter.api.Test;

class RollTest {

    @Test
    void displaysWithSeparatorsSignAndTwoDecimals() {
        assertEquals("-1,234.56", new Roll(-123456).display());
        assertEquals("0.07", new Roll(7).display());
        assertEquals("-0.07", new Roll(-7).display());
        assertEquals("0.00", new Roll(0).display());
        assertEquals("1,000,000.00", new Roll(Roll.MAX).display());
        assertEquals("-1,000,000.00", new Roll(Roll.MIN).display());
    }

    @Test
    void splitsIntoParts() {
        Roll r = new Roll(-123456);
        assertTrue(r.isNegative());
        assertEquals(1234, r.wholePart());
        assertEquals(56, r.decimalPart());
        assertEquals("123456", r.digits());
        assertEquals("007", new Roll(7).digits());
        assertTrue(new Roll(500).isWhole());
    }

    @Test
    void rejectsOutOfRange() {
        assertThrows(IllegalArgumentException.class, () -> new Roll(Roll.MAX + 1));
        assertThrows(IllegalArgumentException.class, () -> new Roll(Roll.MIN - 1));
    }

    @Test
    void outcomeCountIsTwoHundredMillionAndOne() {
        assertEquals(200_000_001L, Roll.OUTCOMES);
    }

    @Test
    void rollsStayInRangeAndCoverBothSigns() {
        RollService service = new RollService(new Random(42));
        int negatives = 0;
        for (int i = 0; i < 100_000; i++) {
            long h = service.roll().hundredths();
            assertTrue(h >= Roll.MIN && h <= Roll.MAX);
            if (h < 0) negatives++;
        }
        // Roughly half should be negative.
        assertTrue(negatives > 48_000 && negatives < 52_000, "negatives = " + negatives);
    }
}
