package com.alexander.roller.roll;

import java.util.Locale;

/**
 * One rolled number, stored as a whole count of hundredths.
 *
 * <p>Why not a {@code double}? Doubles can't represent most decimals exactly
 * (0.1 + 0.2 != 0.3 in Java), which would make checks like "ends in .00" unreliable.
 * Storing hundredths as a {@code long} keeps every value exact:
 * 1,234.56 is stored as 123456 and -0.07 as -7.
 *
 * <p>A {@code record} is a compact, immutable data class: Java generates the
 * constructor, the {@code hundredths()} accessor, equals, hashCode and toString.
 */
public record Roll(long hundredths) {

    public static final long MIN = -100_000_000L; // -1,000,000.00
    public static final long MAX = 100_000_000L;  //  1,000,000.00
    /** Number of possible outcomes: every hundredth from MIN to MAX inclusive. */
    public static final long OUTCOMES = MAX - MIN + 1; // 200,000,001

    public Roll {
        if (hundredths < MIN || hundredths > MAX) {
            throw new IllegalArgumentException("Roll out of range: " + hundredths);
        }
    }

    public boolean isNegative() {
        return hundredths < 0;
    }

    /** The part before the decimal point, without the sign (1,234.56 → 1234). */
    public long wholePart() {
        return Math.abs(hundredths) / 100;
    }

    /** The two digits after the decimal point (1,234.56 → 56, 3.07 → 7). */
    public int decimalPart() {
        return (int) (Math.abs(hundredths) % 100);
    }

    /** True when the decimals are .00. */
    public boolean isWhole() {
        return decimalPart() == 0;
    }

    /** All digits with no sign, separators or point: 1,234.56 → "123456", 0.07 → "007". */
    public String digits() {
        return wholePart() + String.format("%02d", decimalPart());
    }

    /** Human-friendly text such as "-1,234.56". */
    public String display() {
        return (isNegative() ? "-" : "") + String.format(Locale.US, "%,d.%02d", wholePart(), decimalPart());
    }

    @Override
    public String toString() {
        return display();
    }
}
