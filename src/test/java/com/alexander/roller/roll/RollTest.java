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
        assertEquals("2,000,000.00", new Roll(Roll.MAX).display());
        assertEquals("-2,000,000.00", new Roll(Roll.MIN).display());
        assertEquals("-1,321,098.76", new Roll(-132109876).display());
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
    void outcomeCountIsFourHundredMillionAndOne() {
        assertEquals(400_000_001L, Roll.OUTCOMES);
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

    @Test
    void parsesWhatPlayersType() {
        assertEquals(-123456, Roll.parse("-1,234.56").hundredths());
        assertEquals(123450, Roll.parse("1234.5").hundredths());
        assertEquals(4200, Roll.parse("+42").hundredths());
        assertEquals(7, Roll.parse(".07").hundredths());
        assertEquals(-84584592, Roll.parse("  \u2212845 845.92 ").hundredths()); // typographic minus, spaces
        assertEquals(500, Roll.parse("5.").hundredths());
        assertEquals(0, Roll.parse("-0").hundredths());
        assertEquals(Roll.MAX, Roll.parse("2,000,000").hundredths());
        assertEquals(Roll.MIN, Roll.parse("-0002000000.00").hundredths());   // leading zeros are fine
        assertEquals(-132109876, Roll.parse("-1,321,098.76").hundredths());
    }

    @Test
    void refusesWhatIsNotARoll() {
        for (String bad : new String[] {"", "  ", "-", ".", "abc", "1.2.3", "12a", "1e5", "--5", "0x10"}) {
            assertThrows(IllegalArgumentException.class, () -> Roll.parse(bad), bad);
        }
        assertEquals("Rolls have at most two decimals, like 3.14",
                assertThrows(IllegalArgumentException.class, () -> Roll.parse("3.141")).getMessage());
        assertEquals("Rolls go from -2,000,000.00 to 2,000,000.00",
                assertThrows(IllegalArgumentException.class, () -> Roll.parse("2,000,000.01")).getMessage());
        assertThrows(IllegalArgumentException.class, () -> Roll.parse("99999999999999999999999"));
        assertThrows(IllegalArgumentException.class, () -> Roll.parse(null));
    }
}
