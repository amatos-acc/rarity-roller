package com.alexander.roller.rarity;

import java.util.Locale;

/**
 * The shared explainers: one for each kind of rule, so a whole family of categories can
 * use the same one. "Digits add up to 45 or more" and "... to exactly 42" both just need
 * to see the digit sum; their own descriptions say what was needed.
 *
 * <p>Each method returns an {@link Explainer} (a lambda), ready to hand to
 * {@code list.add(...).explain(...)}.
 */
final class Why {

    private Why() {}

    // ---------- Writing numbers the way the card does ----------

    /** The roll as the card shows it: -1,234.56. */
    static String number(RollFacts f) {
        return (f.negative() ? "-" : "") + String.format(Locale.US, "%,d.%02d", f.whole(), f.dec());
    }

    /** The roll without its sign: 1,234.56. */
    static String size(RollFacts f) {
        return String.format(Locale.US, "%,d.%02d", f.whole(), f.dec());
    }

    /** A whole number with commas: 1234 → 1,234. */
    static String n(long value) {
        return String.format(Locale.US, "%,d", value);
    }

    /** The digits with spaces between them: 1 2 3 4 5 6. */
    static String spaced(RollFacts f) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < f.len(); i++) sb.append(i == 0 ? "" : " ").append(f.digit(i));
        return sb.toString();
    }

    /** How many digits belong to the whole part (the rest are the two decimals). */
    static int wholeDigits(RollFacts f) {
        return f.len() - 2;
    }

    // ---------- Explainers ----------

    /**
     * The fallback, for categories that don't have their own explainer yet: the digits the
     * rule reads, side by side with what the rule needs.
     */
    static Explainer digits() {
        return DIGITS;
    }
    // One shared object, so a test can tell which categories still use the fallback.
    private static final Explainer DIGITS = (f, out) -> out.line("The number is " + number(f) + ".")
            .line("Its digits, without the sign, commas or point: " + spaced(f) + ".");

    /** For rules about the whole part, the number before the point (ranges and sets). */
    static Explainer wholePart() {
        return (f, out) -> {
            out.line("The whole part (before the point, ignoring the sign) is " + n(f.whole()) + ".");
            out.markRange(0, wholeDigits(f));
        };
    }

    /** For rules about how far the number is from zero. */
    static Explainer distance() {
        return (f, out) -> out.line(number(f) + " is " + size(f) + " away from zero.");
    }

    /** For rules about the number with its sign (signed ranges such as -1.00 to -430.99). */
    static Explainer signed() {
        return (f, out) -> out.line("The number, sign included, is " + number(f) + ".");
    }

    /** For exact values where the sign doesn't matter: 3.14 counts, and so does -3.14. */
    static Explainer exactly() {
        return (f, out) -> out.line("Ignoring the sign, the number is exactly " + size(f) + ".");
    }

    /** For exact values with a sign: only -273.15 counts, not 273.15. */
    static Explainer exactlySigned() {
        return (f, out) -> out.line("The number, sign included, is exactly " + number(f) + ".");
    }
}
