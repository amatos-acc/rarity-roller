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

    /**
     * The biggest whole part a roll can have: 2,000,000 (it was 1,000,000 until 2026-12-28, then
     * 5,000,000 until 2026-12-31, when it shrank to make counting the odds faster).
     * It can be changed for one run with {@code -Droller.maxWhole=...}, which the range
     * measuring tool (RangeReport) uses to try another range without changing the game.
     * The website always uses the default.
     */
    public static final long MAX_WHOLE = Long.getLong("roller.maxWhole", 2_000_000L);
    public static final long MAX = MAX_WHOLE * 100; //  2,000,000.00, in hundredths
    public static final long MIN = -MAX;           // -2,000,000.00
    /** Number of possible outcomes: every hundredth from MIN to MAX inclusive. */
    public static final long OUTCOMES = MAX - MIN + 1; // 400,000,001

    public Roll {
        if (hundredths < MIN || hundredths > MAX) {
            throw new IllegalArgumentException("Roll out of range: " + hundredths);
        }
    }

    /**
     * Reads a number a player typed, such as "-1,234.56", "1234.5", "+42" or ".07".
     * Commas, spaces and underscores are ignored, so "1 234,56" is not a decimal comma:
     * it reads as 123,456. A typographic minus sign (−) counts as a minus.
     *
     * @throws IllegalArgumentException with a message fit to show the player when the
     *         text is not a number, has more than two decimals, or is out of range
     */
    public static Roll parse(String text) {
        if (text == null) throw new IllegalArgumentException("Type a number, like -1,234.56");
        String s = text.strip().replace('\u2212', '-').replaceAll("[,\\s_]", "");
        boolean negative = s.startsWith("-");
        if (negative || s.startsWith("+")) s = s.substring(1);
        // Digits, then optionally a point and more digits; at least one digit somewhere.
        if (!s.matches("\\d*(\\.\\d*)?") || s.replace(".", "").isEmpty()) {
            throw new IllegalArgumentException("That isn't a number. Try something like -1,234.56");
        }
        int point = s.indexOf('.');
        String whole = point < 0 ? s : s.substring(0, point);
        String decimals = point < 0 ? "" : s.substring(point + 1);
        if (decimals.length() > 2) {
            throw new IllegalArgumentException("Rolls have at most two decimals, like 3.14");
        }
        whole = whole.replaceFirst("^0+", "");
        // More than 12 digits is out of range for sure, and too long would overflow a long.
        long wholeValue = whole.isEmpty() ? 0 : whole.length() > 12 ? Long.MAX_VALUE / 1000 : Long.parseLong(whole);
        long hundredths = wholeValue * 100 + (decimals.isEmpty() ? 0 : Long.parseLong((decimals + "0").substring(0, 2)));
        if (hundredths > MAX) {
            throw new IllegalArgumentException(String.format(Locale.US, "Rolls go from -%,d.00 to %,d.00", MAX_WHOLE, MAX_WHOLE));
        }
        return new Roll(negative ? -hundredths : hundredths);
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
