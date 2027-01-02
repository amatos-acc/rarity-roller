package com.alexander.roller.rarity;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.BitSet;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.NavigableSet;
import java.util.TreeSet;
import java.util.function.LongPredicate;
import java.util.StringJoiner;
import java.util.function.Function;
import java.util.function.IntPredicate;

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
            out.markRange(0, wholeDigits(f));
            out.line("The whole part (before the point, ignoring the sign) is " + n(f.whole()) + ".");
            out.has("whole part " + n(f.whole()));
        };
    }

    /** For rules about how far the number is from zero. */
    static Explainer distance() {
        return (f, out) -> out.has(size(f) + " from zero").line(number(f) + " is " + size(f) + " away from zero.");
    }

    /** For rules about the number with its sign (signed ranges such as -1.00 to -430.99). */
    static Explainer signed() {
        return (f, out) -> out.has(number(f)).line("The number, sign included, is " + number(f) + ".");
    }

    /** For exact values where the sign doesn't matter: 3.14 counts, and so does -3.14. */
    static Explainer exactly() {
        return (f, out) -> out.has(size(f) + (f.negative() ? " (sign ignored)" : "")).line("Ignoring the sign, the number is exactly " + size(f) + ".");
    }

    /** For exact values with a sign: only -273.15 counts, not 273.15. */
    static Explainer exactlySigned() {
        return (f, out) -> out.has(number(f)).line("The number, sign included, is exactly " + number(f) + ".");
    }

    // ---------- Small helpers for the digit explainers ----------

    private static final String[] WORDS = {"no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"};

    /** A count in words: 3 → "three" (bigger numbers stay as digits). */
    static String word(int count) {
        return count < WORDS.length ? WORDS[count] : String.valueOf(count);
    }

    /** A count of digits in words: "one digit", "three digits". */
    static String digitWords(int count) {
        return word(count) + (count == 1 ? " digit" : " digits");
    }

    /** Adds up some numbers with the working: "1 + 2 + 4 = 7". */
    static String sum(java.util.Collection<? extends Number> parts) {
        StringJoiner j = new StringJoiner(" + ");
        long total = 0;
        for (Number x : parts) { j.add(n(x.longValue())); total += x.longValue(); }
        return parts.size() == 1 ? n(total) : j + " = " + n(total);
    }

    /** The squares either side of a number that isn't one: " (7 × 7 = 49, 8 × 8 = 64)". */
    static String squaresAround(long v) {
        long r = (long) Math.floor(Math.sqrt(v));
        return " (" + r + " × " + r + " = " + n(r * r) + ", " + (r + 1) + " × " + (r + 1) + " = " + n((r + 1) * (r + 1)) + ")";
    }

    /** Why a small number isn't prime: " (25 = 5 × 5)", or " (1 isn't counted as prime)". */
    static String notPrimeBecause(long v) {
        if (v < 2) return " (" + v + " isn't counted as prime)";
        for (long p = 2; p * p <= v; p++) if (v % p == 0) return " (" + n(v) + " = " + p + " × " + n(v / p) + ")";
        return "";
    }

    /** How many of a digit, in words: "one 7", "three 7s", "no 0s". */
    static String times(int count, int digit) {
        return word(count) + " " + digit + (count == 1 ? "" : "s");
    }

    /** Digits from (included) to to (not included), with spaces: 3 4 5. */
    static String spaced(RollFacts f, int from, int to) {
        StringJoiner j = new StringJoiner(" ");
        for (int i = Math.max(0, from); i < Math.min(f.len(), to); i++) j.add(String.valueOf(f.digit(i)));
        return j.toString();
    }

    /** Joins words the way a sentence does: "a", "a and b", "a, b and c". */
    static String list(List<String> parts) {
        if (parts.isEmpty()) return "";
        if (parts.size() == 1) return parts.get(0);
        return String.join(", ", parts.subList(0, parts.size() - 1)) + " and " + parts.get(parts.size() - 1);
    }

    /** "the 5", "the 5 and the 3", "the 5, the 3 and the 1" (each digit once). */
    static String theDigits(List<Integer> digits) {
        List<String> parts = new ArrayList<>();
        for (int d : new LinkedHashSet<>(digits)) parts.add("the " + d);
        if (parts.size() == 1) return parts.get(0);
        return String.join(", ", parts.subList(0, parts.size() - 1)) + " and " + parts.get(parts.size() - 1);
    }

    /** "1st", "2nd", "3rd", "4th"... */
    static String ordinal(int n) {
        return n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : switch (n % 10) {
            case 1 -> "st";
            case 2 -> "nd";
            case 3 -> "rd";
            default -> "th";
        });
    }

    /** The first line most digit explainers start with. */
    private static void showDigits(RollFacts f, Explainer.Steps out) {
        out.line("Its digits, without the sign, commas or point: " + spaced(f) + ".");
    }

    // ---------- Digit sums and counts ----------

    /** Adds the digits up: 6 + 9 + 6 + 3 + 4 + 8 + 0 + 6 = 42. */
    static Explainer digitSum() {
        return (f, out) -> {
            StringJoiner sum = new StringJoiner(" + ");
            for (int i = 0; i < f.len(); i++) sum.add(String.valueOf(f.digit(i)));
            out.has("digit sum " + f.sum());
            out.line("Add up its digits: " + sum + " = " + f.sum() + ".");
        };
    }

    /** Finds every copy of one digit and highlights them. */
    static Explainer count(int digit) {
        return (f, out) -> {
            showDigits(f, out);
            for (int i = 0; i < f.len(); i++) if (f.digit(i) == digit) out.mark(i);
            int c = f.count(digit);
            out.has(times(c, digit));
            out.line(c == 0 ? "There is no " + digit + " anywhere."
                    : "There " + (c == 1 ? "is " : "are ") + times(c, digit) + " (highlighted).");
        };
    }

    /** Counts several digits at once: "one 1, two 2s and no 3s". */
    static Explainer counts(int... digits) {
        return (f, out) -> {
            showDigits(f, out);
            List<String> parts = new ArrayList<>();
            for (int k : digits) {
                parts.add(times(f.count(k), k));
                for (int i = 0; i < f.len(); i++) if (f.digit(i) == k) out.mark(i);
            }
            out.has(list(parts));
            out.line("It has " + String.join(", ", parts.subList(0, parts.size() - 1)) + " and "
                    + parts.get(parts.size() - 1) + ".");
        };
    }

    /** How many times each digit appears, most common first; the most common is highlighted. */
    static Explainer tally() {
        return (f, out) -> {
            showDigits(f, out);
            List<Integer> present = new ArrayList<>();
            for (int k = 0; k < 10; k++) if (f.count(k) > 0) present.add(k);
            present.sort((a, b) -> f.count(b) - f.count(a));   // most common first; ties stay smallest first
            List<String> parts = new ArrayList<>();
            for (int k : present) parts.add(times(f.count(k), k));
            out.line("It has " + (parts.size() == 1 ? parts.get(0)
                    : String.join(", ", parts.subList(0, parts.size() - 1)) + " and " + parts.get(parts.size() - 1)) + ".");
            out.has(parts.size() <= 4 ? list(parts) : word(present.size()) + " different digits (most: " + parts.get(0) + ")");
            out.line("That's " + word(present.size()) + " different digit" + (present.size() == 1 ? "" : "s") + ".");
        };
    }

    /**
     * The tally, highlighting the digits whose count passes the test: tally(c -> c >= 4)
     * for "four of the same digit anywhere". When exactly two digits pass ("two different
     * digits each appear three times"), the second one gets the other colour.
     */
    static Explainer tally(IntPredicate countTest) {
        return tally().then((f, out) -> {
            List<Integer> hits = new ArrayList<>();
            for (int k = 0; k < 10; k++) if (countTest.test(f.count(k))) hits.add(k);
            for (int i = 0; i < f.len(); i++) {
                int at = hits.indexOf(f.digit(i));
                if (at < 0) continue;
                if (at == 1 && hits.size() == 2) out.markOther(i, i + 1);
                else out.mark(i);
            }
        });
    }

    /** Checks the digits one by one against a test, naming any that fail. */
    static Explainer everyDigit(String what, IntPredicate test) {
        return (f, out) -> {
            showDigits(f, out);
            List<Integer> bad = new ArrayList<>();
            for (int i = 0; i < f.len(); i++) {
                if (!test.test(f.digit(i))) {
                    bad.add(f.digit(i));
                    out.mark(i);
                }
            }
            out.need("every digit " + what);
            out.has(bad.isEmpty() ? "every digit " + what : "not " + what + ": " + list(bad.stream().map(String::valueOf).toList()));
            if (bad.isEmpty()) {
                out.markRange(0, f.len());
                out.line("Every one of them is " + what + ".");
            } else {
                out.line("Not " + what + ": " + theDigits(bad) + " (highlighted).");
            }
        };
    }

    /** Sorts the digits, to see which ones are there and how far apart they are. */
    static Explainer sorted() {
        return (f, out) -> {
            showDigits(f, out);
            char[] d = f.digits().toCharArray();
            Arrays.sort(d);
            StringJoiner j = new StringJoiner(" ");
            for (char c : d) j.add(String.valueOf(c));
            out.line("Sorted from smallest to largest: " + j + ".");
            out.has(word(f.distinct()) + " different digit" + (f.distinct() == 1 ? "" : "s") + ", " + d[0] + " to " + d[d.length - 1]);
            out.line("Smallest " + d[0] + ", largest " + d[d.length - 1] + "; " + word(f.distinct())
                    + " different digit" + (f.distinct() == 1 ? "" : "s") + " out of " + word(f.len()) + ".");
        };
    }

    /** Labels each digit odd or even. */
    static Explainer parity() {
        return (f, out) -> {
            StringJoiner j = new StringJoiner(" · ");
            int odd = 0;
            for (int i = 0; i < f.len(); i++) {
                boolean isOdd = f.digit(i) % 2 == 1;
                if (isOdd) odd++;
                j.add(f.digit(i) + (isOdd ? " odd" : " even"));
            }
            out.line("Digit by digit: " + j + ".");
            out.has(word(odd) + " odd, " + word(f.len() - odd) + " even");
            out.line("That's " + word(odd) + " odd and " + word(f.len() - odd) + " even.");
        };
    }

    /** Adds the digits and multiplies them, side by side. */
    static Explainer sumAndProduct() {
        return (f, out) -> {
            StringJoiner plus = new StringJoiner(" + "), timesSign = new StringJoiner(" × ");
            long product = 1;
            for (int i = 0; i < f.len(); i++) {
                plus.add(String.valueOf(f.digit(i)));
                timesSign.add(String.valueOf(f.digit(i)));
                product *= f.digit(i);
            }
            out.line("Added: " + plus + " = " + f.sum() + ".");
            out.has("sum " + f.sum() + ", product " + n(product));
            out.line("Multiplied: " + timesSign + " = " + n(product) + ".");
        };
    }

    // ---------- Runs and steps ----------

    /** Highlights the longest run of one digit. */
    static Explainer sameRun() {
        return (f, out) -> {
            showDigits(f, out);
            int bestStart = 0, best = 1;
            for (int i = 1, start = 0; i < f.len(); i++) {
                if (f.digit(i) != f.digit(i - 1)) start = i;
                if (i - start + 1 > best) { best = i - start + 1; bestStart = start; }
            }
            out.has(best == 1 ? "no digit next to a twin" : "longest run: " + times(best, f.digit(bestStart)));
            if (best == 1) {
                out.line("No digit sits right next to the same digit.");
            } else {
                out.markRange(bestStart, bestStart + best);
                out.line("The longest run of one digit is " + spaced(f, bestStart, bestStart + best) + ": "
                        + times(best, f.digit(bestStart)) + " in a row.");
            }
        };
    }

    /** Highlights every run of two or more of the same digit. */
    static Explainer runs() {
        return (f, out) -> {
            showDigits(f, out);
            List<String> found = new ArrayList<>();
            for (int start = 0, i = 1; i <= f.len(); i++) {
                if (i == f.len() || f.digit(i) != f.digit(start)) {
                    if (i - start >= 2) {
                        // Each run in its own colour, so 333 and 44 read as two runs.
                        out.markGroup(found.size(), start, i);
                        found.add(f.digits().substring(start, i));
                    }
                    start = i;
                }
            }
            out.has(found.isEmpty() ? "no runs" : (found.size() == 1 ? "one run: " : word(found.size()) + " runs: ") + String.join(", ", found));
            out.line(found.isEmpty() ? "No digit sits right next to the same digit."
                    : "Runs of the same digit: " + String.join(", ", found) + ".");
        };
    }

    /**
     * Highlights the longest stretch where each digit is a fixed step from the one before:
     * stepRun(1) counts up by 1, stepRun(-2) counts down by 2, stepRun(3, -3) takes either.
     */
    static Explainer stepRun(int... steps) {
        return (f, out) -> {
            showDigits(f, out);
            int bestStart = 0, best = 1, bestStep = steps[0];
            for (int step : steps) {
                for (int i = 1, start = 0; i < f.len(); i++) {
                    if (f.digit(i) - f.digit(i - 1) != step) start = i;
                    if (i - start + 1 > best) { best = i - start + 1; bestStart = start; bestStep = step; }
                }
            }
            out.has(best == 1 ? "no two digits in a row" : "longest: " + spaced(f, bestStart, bestStart + best) + " (" + digitWords(best) + ")");
            if (best == 1) {
                StringJoiner how = new StringJoiner(" or ");
                for (int step : steps) how.add(stepWords(step));
                out.line("No two neighboring digits count " + how + ".");
            } else {
                out.markRange(bestStart, bestStart + best);
                out.line("The longest stretch counting " + stepWords(bestStep) + " is "
                        + spaced(f, bestStart, bestStart + best) + ": " + word(best) + " digits.");
            }
        };
    }

    private static String stepWords(int step) {
        return (step > 0 ? "up" : "down") + " by " + Math.abs(step);
    }

    /** Shows the change from each digit to the next: 1 (+4) 5 (−3) 2 (=) 2. */
    static Explainer steps() {
        return (f, out) -> {
            StringBuilder sb = new StringBuilder().append(f.digit(0));
            for (int i = 1; i < f.len(); i++) {
                int change = f.digit(i) - f.digit(i - 1);
                sb.append(change > 0 ? " (+" + change + ") " : change < 0 ? " (−" + -change + ") " : " (=) ")
                        .append(f.digit(i));
            }
            StringJoiner changes = new StringJoiner(" ");
            for (int i = 1; i < f.len(); i++) {
                int change = f.digit(i) - f.digit(i - 1);
                changes.add(change > 0 ? "+" + change : change < 0 ? "−" + -change : "=");
            }
            out.has("steps " + changes);
            out.line("From each digit to the next: " + sb + ".");
        };
    }

    // ---------- Parts of the number ----------

    /** Highlights the first k digits. */
    static Explainer start(int k) {
        return (f, out) -> {
            showDigits(f, out);
            int to = Math.min(k, f.len());
            out.markRange(0, to);
            out.has("starts " + spaced(f, 0, to));
            out.line(k == 1 ? "It starts with " + f.first() + "."
                    : "The first " + digitWords(to) + (to == 1 ? " is " : " are ") + spaced(f, 0, to) + ".");
        };
    }

    /** Highlights the last k digits. */
    static Explainer finish(int k) {
        return (f, out) -> {
            showDigits(f, out);
            int from = Math.max(0, f.len() - k);
            out.markRange(from, f.len());
            out.has("ends " + spaced(f, from, f.len()));
            out.line(k == 1 ? "It ends with " + f.last() + "."
                    : "The last " + digitWords(f.len() - from) + (f.len() - from == 1 ? " is " : " are ") + spaced(f, from, f.len()) + ".");
        };
    }

    /** Highlights the first k and the last k digits. */
    static Explainer ends(int k) {
        return (f, out) -> {
            showDigits(f, out);
            int to = Math.min(k, f.len()), from = Math.max(0, f.len() - k);
            out.markRange(0, to).markOther(from, f.len());
            out.has("starts " + spaced(f, 0, to) + ", ends " + spaced(f, from, f.len()));
            out.line(k == 1 ? "It starts with " + f.first() + " and ends with " + f.last() + "."
                    : "It starts " + spaced(f, 0, to) + " and ends " + spaced(f, from, f.len()) + ".");
        };
    }

    /** Splits the digits into two halves and adds each one up. */
    static Explainer halves() {
        return (f, out) -> {
            showDigits(f, out);
            halvesFrom(f, 0, out);
        };
    }

    /** Splits the digits from {@code from} on into two halves and adds each half up. */
    private static void halvesFrom(RollFacts f, int from, Explainer.Steps out) {
        int n = f.len() - from;
        if (n % 2 != 0) {
            out.line("There are " + word(n) + " digits, an odd number, so they can't split into two equal halves.");
            return;
        }
        int h = n / 2, first = 0, second = 0;
        for (int i = 0; i < h; i++) { first += f.digit(from + i); second += f.digit(from + i + h); }
        out.has("halves add to " + first + " and " + second);
        out.markRange(from, from + h);
        out.line("First half: " + spaced(f, from, from + h) + " (" + spaced(f, from, from + h).replace(" ", " + ") + " = " + first + ").");
        out.markOther(from + h, f.len());
        out.line("Second half: " + spaced(f, from + h, f.len()) + " (" + spaced(f, from + h, f.len()).replace(" ", " + ") + " = " + second + ").");
    }

    /** Reads the digits in pairs: 14 | 15 | 42 | 69. */
    static Explainer pairs() {
        return (f, out) -> readPairs(f, 0, out);
    }

    /** Reads the digits from {@code from} on in pairs. */
    private static void readPairs(RollFacts f, int from, Explainer.Steps out) {
        StringJoiner j = new StringJoiner(" | ");
        for (int i = from, g = 0; i < f.len(); i += 2, g++) {
            j.add(f.digits().substring(i, Math.min(i + 2, f.len())));
            out.markGroup(g, i, Math.min(i + 2, f.len()));   // each pair in its own colour
        }
        out.has("pairs " + j);
        out.line("Read in pairs: " + j + ".");
    }

    /** Reads the digits in pairs and adds each pair up. */
    static Explainer pairSums() {
        return (f, out) -> addPairs(f, 0, out);
    }

    /** Reads the digits from {@code from} on in pairs, then adds each pair up. */
    private static void addPairs(RollFacts f, int from, Explainer.Steps out) {
        readPairs(f, from, out);
        StringJoiner j = new StringJoiner(", ");
        for (int i = from; i + 1 < f.len(); i += 2) {
            j.add(f.digit(i) + " + " + f.digit(i + 1) + " = " + (f.digit(i) + f.digit(i + 1)));
        }
        out.has("pair sums " + j.toString().replaceAll("\\d \\+ \\d = ", ""));
        out.line("Each pair added up: " + j + ".");
    }

    // ---------- Rules that read the last eight digits ----------
    // Pair and half rules need an even number of digits. A roll of 1,000,000 or more has nine
    // (seven in the whole part, two decimals), so these rules leave its first digit out and
    // read the last eight. Players can check by covering the first digit.

    /** Where the last eight digits start: 1 on a nine-digit roll, otherwise 0. */
    static int eightFrom(RollFacts f) {
        return f.len() == 9 ? 1 : 0;
    }

    /** On a nine-digit roll, says that its first digit is left out. */
    static Explainer lastEight() {
        return (f, out) -> {
            if (eightFrom(f) > 0) {
                out.line("Only the last eight digits count, so the first digit, " + f.digit(0) + ", is left out.");
            }
        };
    }

    /** Pairs, reading the last eight digits of a nine-digit roll. */
    static Explainer lastEightPairs() {
        return lastEight().then((f, out) -> readPairs(f, eightFrom(f), out));
    }

    /** Pairs added up, reading the last eight digits of a nine-digit roll. */
    static Explainer lastEightPairSums() {
        return lastEight().then((f, out) -> addPairs(f, eightFrom(f), out));
    }

    /** Two halves, reading the last eight digits of a nine-digit roll. */
    static Explainer lastEightHalves() {
        return lastEight().then((f, out) -> {
            showDigits(f, out);
            halvesFrom(f, eightFrom(f), out);
        });
    }

    /** Odd or even digit by digit, reading the last eight digits of a nine-digit roll. */
    static Explainer lastEightParity() {
        return lastEight().then((f, out) -> {
            int from = eightFrom(f);
            StringJoiner j = new StringJoiner(" · ");
            for (int i = from; i < f.len(); i++) j.add(f.digit(i) + (f.digit(i) % 2 == 1 ? " odd" : " even"));
            out.line("Digit by digit: " + j + ".");
        });
    }

    /** Cuts the digits into blocks of p, to show a repeating pattern: 621 | 621 | 6. */
    static Explainer period(int p) {
        return (f, out) -> {
            StringJoiner j = new StringJoiner(" | ");
            for (int i = 0; i < f.len(); i += p) j.add(f.digits().substring(i, Math.min(i + p, f.len())));
            out.has(nothingDiffers(f, p) ? "repeats every " + word(p) + ": " + j : "blocks " + j + " (they break)");
            out.line("Cut into blocks of " + word(p) + ": " + j + ".");
            for (int i = p; i < f.len(); i++) if (f.digit(i) != f.digit(i - p)) out.mark(i);
            if (f.len() > p && !nothingDiffers(f, p)) {
                out.line("The highlighted digits don't match the digit " + word(p) + " places before them.");
            }
        };
    }

    private static boolean nothingDiffers(RollFacts f, int p) {
        for (int i = p; i < f.len(); i++) if (f.digit(i) != f.digit(i - p)) return false;
        return true;
    }

    /** Every other digit, from the 1st and from the 2nd. */
    static Explainer everyOther() {
        return (f, out) -> {
            StringJoiner odd = new StringJoiner(" "), even = new StringJoiner(" ");
            for (int i = 0; i < f.len(); i++) (i % 2 == 0 ? odd : even).add(String.valueOf(f.digit(i)));
            for (int i = 0; i < f.len(); i += 2) out.mark(i);
            out.has(odd + " | " + even);
            out.line("Every other digit from the 1st (highlighted): " + odd + ".");
            out.line("Every other digit from the 2nd: " + even + ".");
        };
    }

    /** The whole part's comma groups: 245,246 → 245 and 246. */
    static Explainer groups() {
        return (f, out) -> {
            String[] parts = n(f.whole()).split(",");
            int w = wholeDigits(f);
            // One colour per comma group: 1,214,438 → 1 | 214 | 438.
            for (int g = 0, end = w; g < parts.length; g++) {
                int start = end - parts[parts.length - 1 - g].length();
                out.markGroup(parts.length - 1 - g, start, end);
                end = start;
            }
            out.has("groups " + String.join(" | ", parts));
            out.line(parts.length == 1
                    ? "The whole part, " + n(f.whole()) + ", is a single comma group (it is under 1,000)."
                    : "The whole part, " + n(f.whole()) + ", has the comma groups " + String.join(" and ", parts) + ".");
        };
    }

    // ---------- Mirrors and hidden shapes ----------

    /** Forwards next to backwards, highlighting where they differ. */
    static Explainer mirror() {
        return (f, out) -> {
            String forwards = spaced(f);
            String backwards = new StringBuilder(forwards).reverse().toString();
            out.has(forwards.equals(backwards) ? "reads the same both ways" : "backwards " + backwards.replace(" ", ""));
            out.line("Forwards: " + forwards + ".");
            out.line("Backwards: " + backwards + ".");
            for (int i = 0; i < f.len(); i++) if (f.digit(i) != f.digit(f.len() - 1 - i)) out.mark(i);
            if (!forwards.equals(backwards)) out.line("They differ at the highlighted digits.");
        };
    }

    /** The whole part forwards and backwards. */
    static Explainer mirrorWhole() {
        return (f, out) -> {
            String w = Long.toString(f.whole());
            out.markRange(0, wholeDigits(f));
            out.line("The whole part is " + n(f.whole()) + ".");
            out.has("whole part backwards " + new StringBuilder(w).reverse());
            out.line("Its digits forwards: " + String.join(" ", w.split("")) + "; backwards: "
                    + String.join(" ", new StringBuilder(w).reverse().toString().split("")) + ".");
        };
    }

    /** Finds k digits in a row that read the same both ways. */
    static Explainer palindromeInside(int k) {
        return (f, out) -> {
            showDigits(f, out);
            out.need(word(k) + " digits in a row reading the same both ways");
            for (int start = 0; start + k <= f.len(); start++) {
                boolean same = true;
                for (int i = 0; i < k / 2 && same; i++) same = f.digit(start + i) == f.digit(start + k - 1 - i);
                if (same) {
                    out.has(spaced(f, start, start + k));
                    out.markRange(start, start + k);
                    out.line("These " + word(k) + " in a row read the same both ways: " + spaced(f, start, start + k) + ".");
                    return;
                }
            }
            out.has("none");
            out.line("No " + word(k) + " digits in a row read the same both ways.");
        };
    }

    /** Finds a digit with the same digit on both sides, like 393. */
    static Explainer sandwich() {
        return (f, out) -> {
            showDigits(f, out);
            for (int i = 0; i + 2 < f.len(); i++) {
                if (f.digit(i) == f.digit(i + 2)) {
                    out.has(spaced(f, i, i + 3));
                    out.markRange(i, i + 3);
                    out.line(spaced(f, i, i + 3) + ": the " + f.digit(i + 1) + " has a " + f.digit(i) + " on both sides.");
                    return;
                }
            }
            out.has("no sandwich");
            out.line("No digit has the same digit on both sides of it.");
        };
    }

    /** Pairs each digit with its mirror partner (1st with last, 2nd with second-last...) and adds them. */
    static Explainer mirrorSums() {
        return (f, out) -> {
            StringJoiner j = new StringJoiner(", ");
            for (int i = 0; i < f.len() / 2; i++) {
                int a = f.digit(i), b = f.digit(f.len() - 1 - i);
                j.add(a + " + " + b + " = " + (a + b));
            }
            out.line("Its digits: " + spaced(f) + ".");
            out.has("mirror sums " + j.toString().replaceAll("\\d \\+ \\d = ", ""));
            out.line("From the outside in, each digit plus its mirror partner: " + j + ".");
        };
    }

    /** Turns the number upside down: 0, 1 and 8 stay, 6 and 9 swap, the rest can't be turned. */
    static Explainer upsideDown() {
        return (f, out) -> {
            String turned = "01----9-86";   // what each digit becomes; - means it isn't a digit upside down
            List<Integer> cannot = new ArrayList<>();
            for (int i = 0; i < f.len(); i++) {
                if (turned.charAt(f.digit(i)) == '-') { cannot.add(f.digit(i)); out.mark(i); }
            }
            StringBuilder sb = new StringBuilder();
            for (int i = f.len() - 1; i >= 0; i--) {   // turning it over also reverses the order
                char c = turned.charAt(f.digit(i));
                sb.append(sb.length() == 0 ? "" : " ").append(c == '-' ? "?" : String.valueOf(c));
            }
            showDigits(f, out);
            if (!cannot.isEmpty()) {
                String names = theDigits(cannot);
                out.line(Character.toUpperCase(names.charAt(0)) + names.substring(1)
                        + (new LinkedHashSet<>(cannot).size() == 1 ? " doesn't" : " don't")
                        + " look like a digit upside down (highlighted).");
            }
            out.has(cannot.isEmpty() ? "upside down: " + sb.toString().replace(" ", "") : "cannot turn " + list(new LinkedHashSet<>(cannot).stream().map(String::valueOf).toList()));
            out.line("Turned upside down, it reads: " + sb + ".");
        };
    }

    /** Compares the first (or last) digit with the biggest of all the others. */
    static Explainer biggestEnd(boolean first) {
        return (f, out) -> {
            showDigits(f, out);
            int end = first ? 0 : f.len() - 1, rest = -1;
            for (int i = 0; i < f.len(); i++) if (i != end) rest = Math.max(rest, f.digit(i));
            out.mark(end);
            out.has((first ? "first " : "last ") + f.digit(end) + ", the rest at most " + rest);
            out.line("The " + (first ? "first" : "last") + " digit is " + f.digit(end)
                    + "; the biggest of all the others is " + rest + ".");
        };
    }

    /** Finds the pair of different digits that shows up most often, like 80 in 780,380.80. */
    static Explainer repeatedPair() {
        return (f, out) -> {
            showDigits(f, out);
            String s = f.digits(), best = null;
            int bestTimes = 0;
            for (int i = 0; i + 1 < s.length(); i++) {
                if (s.charAt(i) == s.charAt(i + 1)) continue;
                String pair = s.substring(i, i + 2);
                int times = 0;
                for (int at = s.indexOf(pair); at >= 0; at = s.indexOf(pair, at + 1)) times++;
                if (times > bestTimes) { bestTimes = times; best = pair; }
            }
            if (best == null) {
                out.line("Every neighbor matches the digit beside it, so there is no pair of different digits.");
                return;
            }
            out.has(best + " " + (bestTimes == 1 ? "once" : bestTimes == 2 ? "twice" : bestTimes + " times"));
            for (int at = s.indexOf(best); at >= 0; at = s.indexOf(best, at + 1)) out.markRange(at, at + 2);
            out.line("The pair " + best + " shows up most: " + (bestTimes == 1 ? "once" : bestTimes == 2 ? "twice"
                    : bestTimes + " times") + " (highlighted).");
        };
    }

    /** Looks for a run of digits somewhere in the number, like 123 or 404. */
    static Explainer contains(String... patterns) {
        return (f, out) -> {
            showDigits(f, out);
            String s = f.digits();
            out.need(list(List.of(patterns)).replace(" and ", " or ") + " in the digits");
            out.has("none of them");
            for (int k = patterns.length - 1; k >= 0; k--) {   // the first pattern found wins (written last)
                int at = s.indexOf(patterns[k]);
                if (at >= 0) out.has(patterns[k] + " from the " + ordinal(at + 1) + " digit");
            }
            for (String p : patterns) {
                int at = s.indexOf(p);
                if (at >= 0) {
                    out.markRange(at, at + p.length());
                    out.line(p + " is in there, starting at the " + ordinal(at + 1) + " digit (highlighted).");
                } else {
                    out.line("There's no " + p + " anywhere in it.");
                }
            }
        };
    }

    // ---------- Maths: which number does the rule look at? ----------

    /**
     * The number a maths rule reads. Each constant writes its own first line, highlights its
     * digits and hands the number back, so one explainer works for all three kinds of rule.
     */
    enum Source {
        /** A whole number, .00 exactly ("A whole number that is prime"). */
        WHOLE_NUMBER {
            long intro(RollFacts f, Explainer.Steps out) {
                out.markRange(0, wholeDigits(f));
                if (!f.isWhole()) out.hasFinally(String.format(Locale.US, "decimals .%02d, not a whole number", f.dec()));
                out.line(f.isWhole() ? "It is a whole number: " + n(f.whole()) + "."
                        : String.format(Locale.US, "It has decimals (.%02d), so it isn't a whole number. Its whole part is %s.",
                                f.dec(), n(f.whole())));
                return f.whole();
            }
        },
        /** The whole part, any decimals ("The whole part is prime, any decimals"). */
        WHOLE_PART {
            long intro(RollFacts f, Explainer.Steps out) {
                out.markRange(0, wholeDigits(f));
                out.line("The whole part (before the point, ignoring the sign) is " + n(f.whole()) + ".");
                return f.whole();
            }
        },
        /** Every digit read as one number, point ignored ("The digits, read as one number ..."). */
        ALL_DIGITS {
            long intro(RollFacts f, Explainer.Steps out) {
                out.markRange(0, f.len());
                out.line("Read as one number (no sign, commas or point), its digits make " + n(f.abs()) + ".");
                return f.abs();
            }
        };

        abstract long intro(RollFacts f, Explainer.Steps out);

        /**
         * The same first line, without highlighting. Divisibility reads every digit of the
         * number at once, so no digit deserves a highlight more than another.
         */
        long read(RollFacts f, Explainer.Steps out) {
            Explainer.Steps plain = new Explainer.Steps();
            long v = intro(f, plain);
            plain.lines().forEach(out::line);
            out.takeScorecard(plain);
            return v;
        }
    }

    // ---------- Maths helpers ----------

    /** The prime factors of n, smallest first, with repeats: 12 → [2, 2, 3]. Works past 1,000,000. */
    static List<Long> primeFactors(long n) {
        List<Long> found = new ArrayList<>();
        for (long p = 2; p * p <= n; p++) {
            while (n % p == 0) {
                found.add(p);
                n /= p;
            }
        }
        if (n > 1) found.add(n);
        return found;
    }

    private static final String SUPERSCRIPTS = "⁰¹²³⁴⁵⁶⁷⁸⁹";

    /** 5 → ⁵, 12 → ¹². */
    static String power(int exponent) {
        StringBuilder sb = new StringBuilder();
        for (char c : String.valueOf(exponent).toCharArray()) sb.append(SUPERSCRIPTS.charAt(c - '0'));
        return sb.toString();
    }

    /** Prime factors written with powers: [2, 2, 2, 3, 5] → 2³ × 3 × 5. */
    static String product(List<Long> factors) {
        StringJoiner j = new StringJoiner(" × ");
        for (int i = 0; i < factors.size(); ) {
            int k = i;
            while (k < factors.size() && factors.get(k).equals(factors.get(i))) k++;
            j.add(n(factors.get(i)) + (k - i > 1 ? power(k - i) : ""));
            i = k;
        }
        return j.toString();
    }

    static boolean isPrime(long n) {
        return n >= 2 && primeFactors(n).size() == 1;
    }

    /** "prime" or "not prime (= 3 × 7³)". */
    static String primeOrNot(long n) {
        if (n < 2) return "not prime";
        List<Long> f = primeFactors(n);
        return f.size() == 1 ? "prime" : "not prime (" + n(n) + " = " + product(f) + ")";
    }

    /** Writes the factoring steps for n, dividing by the smallest prime each time. */
    static void factorSteps(long n, Explainer.Steps out) {
        if (n < 2) {
            out.has("no prime factors");
            out.line(n(n) + " has no prime factors (primes start at 2).");
            return;
        }
        List<Long> f = primeFactors(n);
        out.has(f.size() == 1 ? "prime" : n(n) + " = " + product(f));
        if (f.size() == 1) {
            out.line("No prime up to √" + n(n) + " ≈ " + n((long) Math.sqrt(n)) + " divides it evenly, so "
                    + n(n) + " is prime.");
            return;
        }
        StringJoiner chain = new StringJoiner(" → ");
        long m = n;
        for (int i = 0; i < f.size() - 1; i++) {
            chain.add(n(m) + " ÷ " + n(f.get(i)) + " = " + n(m / f.get(i)));
            m /= f.get(i);
        }
        chain.add(n(m) + " is prime");
        out.line("Divide by the smallest prime that fits, again and again: " + chain + ".");
        long different = f.stream().distinct().count();
        out.line("So " + n(n) + " = " + product(f) + ": " + word(f.size()) + " prime factors"
                + (different == f.size() ? ", all different." : " counting repeats (" + (different == 1 ? "all the same prime" : word((int) different) + " different primes") + ")."));
    }

    // ---------- Maths explainers ----------

    /** Factors the number, step by step. */
    static Explainer factors(Source source) {
        return (f, out) -> factorSteps(source.intro(f, out), out);
    }

    /** Checks the numbers a set distance away: is n − 2 or n + 2 prime? */
    static Explainer nearbyPrimes(Source source, int... gaps) {
        return (f, out) -> {
            long v = source.intro(f, out);
            for (int gap : gaps) {
                out.has(n(v - gap) + (isPrime(v - gap) ? " prime" : " not prime") + ", " + n(v + gap) + (isPrime(v + gap) ? " prime" : " not prime"));
                out.line(n(v) + " − " + gap + " = " + n(v - gap) + " is " + primeOrNot(v - gap) + "; "
                        + n(v) + " + " + gap + " = " + n(v + gap) + " is " + primeOrNot(v + gap) + ".");
            }
        };
    }

    /** Sophie Germain: is 2p + 1 prime too? */
    static Explainer doublePlusOne(Source source) {
        return (f, out) -> {
            long v = source.intro(f, out);
            out.has("2 × " + n(v) + " + 1 = " + n(2 * v + 1) + (isPrime(2 * v + 1) ? ", prime" : ", not prime"));
            out.line("2 × " + n(v) + " + 1 = " + n(2 * v + 1) + ", which is " + primeOrNot(2 * v + 1) + ".");
        };
    }

    /** Emirp: the number backwards, and whether that is prime. */
    static Explainer backwardsPrime(Source source) {
        return (f, out) -> {
            long v = source.intro(f, out);
            long r = NumberSets.reverse(v);
            out.has("backwards " + n(r) + (r == v ? ", the same" : isPrime(r) ? ", prime" : ", not prime"));
            out.line("Backwards it is " + n(r) + (r == v ? ", the same number" : ", which is " + primeOrNot(r)) + ".");
        };
    }

    /** The closest primes below and above. */
    static Explainer nearestPrimes(Source source) {
        return (f, out) -> {
            long v = source.intro(f, out);
            long below = v - 1, above = v + 1;
            while (below >= 2 && !isPrime(below)) below--;
            while (!isPrime(above)) above++;
            out.has("nearest primes " + (below >= 2 ? (v - below) + " below, " : "") + (above - v) + " above");
            out.line((below >= 2 ? "The closest prime below is " + n(below) + " (" + (v - below) + " away)"
                    : "There is no prime below it") + "; the closest above is " + n(above) + " (" + (above - v) + " away).");
        };
    }

    /** Proper divisors (every divisor smaller than the number), added up. */
    static Explainer divisorSum(Source source) {
        return (f, out) -> {
            long v = source.intro(f, out);
            if (v < 1) {
                out.line("0 has no divisors to add up.");
                return;
            }
            List<Long> divisors = new ArrayList<>();
            for (long d = 1; d < v && d <= v / 2; d++) if (v % d == 0) divisors.add(d);
            long sum = divisors.stream().mapToLong(Long::longValue).sum();
            StringJoiner j = new StringJoiner(", ");
            for (int i = 0; i < divisors.size(); i++) {
                if (i == 24 && divisors.size() > 26) { j.add("… " + (divisors.size() - 25) + " more …"); i = divisors.size() - 2; continue; }
                j.add(n(divisors.get(i)));
            }
            out.has("divisors add to " + n(sum));
            out.line("Its divisors smaller than itself: " + (divisors.isEmpty() ? "none" : j) + ".");
            // Up to 12 divisors, show the sum written out; more would make a wall of numbers.
            String added = divisors.size() >= 2 && divisors.size() <= 12 ? sum(divisors) : "They add up to " + n(sum);
            if (divisors.size() >= 2 && divisors.size() <= 12) added = "Added up: " + added;
            out.line(added + ", which is " + (sum > v ? "more than" : sum < v ? "less than" : "exactly") + " " + n(v) + ".");
        };
    }

    /** Amicable: the divisor sum, then the divisor sum of that, to see if it comes back. */
    static Explainer amicable(Source source) {
        return divisorSum(source).then((f, out) -> {
            long v = f.whole();
            long partner = NumberSets.properDivisorSum(v);
            if (v < 1 || partner < 1) return;
            long back = NumberSets.properDivisorSum(partner);
            out.has(n(v) + " → " + n(partner) + " → " + n(back));
            out.line(partner == v ? "That's the number itself, so it is perfect, not part of a pair."
                    : "Now " + n(partner) + "'s smaller divisors add up to " + n(back) + (back == v
                            ? ": back to " + n(v) + ", so " + n(v) + " and " + n(partner) + " are a pair."
                            : ", not back to " + n(v) + "."));
        });
    }

    /** How many divisors the number has, from its prime factors. */
    static Explainer divisorCount(Source source) {
        return (f, out) -> {
            long v = source.intro(f, out);
            if (v < 1) {
                out.line("0 isn't counted: every number divides it.");
                return;
            }
            List<Long> fs = primeFactors(v);
            long count = 1;
            StringJoiner how = new StringJoiner(" × ");
            for (int i = 0; i < fs.size(); ) {
                int k = i;
                while (k < fs.size() && fs.get(k).equals(fs.get(i))) k++;
                count *= (k - i + 1);
                how.add(String.valueOf(k - i + 1));
                i = k;
            }
            out.has(n(count) + " divisor" + (count == 1 ? "" : "s"));
            out.line(v == 1 ? "1 has just one divisor: itself."
                    : n(v) + " = " + product(fs) + ", so it has " + how + " = " + n(count) + " divisors (add 1 to each power, then multiply).");
        };
    }

    /** Smith number: the digit sum of the number against the digit sum of its prime factors. */
    static Explainer smith(Source source) {
        return (f, out) -> {
            long v = source.intro(f, out);
            if (v < 2) {
                out.line(n(v) + " has no prime factors.");
                return;
            }
            List<Long> fs = primeFactors(v);
            StringJoiner plus = new StringJoiner(" + ");
            int factorDigits = 0;
            for (long p : fs) {
                for (char c : Long.toString(p).toCharArray()) plus.add(String.valueOf(c));
                factorDigits += NumberSets.digitSum(p);
            }
            StringJoiner own = new StringJoiner(" + ");
            for (char c : Long.toString(v).toCharArray()) own.add(String.valueOf(c));
            out.has(fs.size() == 1 ? "prime (not counted)" : "digits " + NumberSets.digitSum(v) + ", factor digits " + factorDigits);
            out.line(fs.size() == 1 ? n(v) + " is prime, and primes don't count."
                    : n(v) + " = " + String.join(" × ", fs.stream().map(Why::n).toList()) + ".");
            if (fs.size() > 1) {
                out.line("Its digits: " + own + " = " + NumberSets.digitSum(v) + ".");
                out.line("Its prime factors' digits: " + plus + " = " + factorDigits + ".");
            }
        };
    }

    /** Divides the number by d and shows the remainder. */
    static Explainer divides(Source source, long d) {
        return (f, out) -> {
            long v = source.read(f, out);
            out.need("divides by " + n(d));
            out.has(v % d == 0 ? "÷ " + n(d) + " exactly" : "÷ " + n(d) + " leaves " + n(v % d));
            out.line(n(v) + " ÷ " + n(d) + " = " + n(v / d) + (v % d == 0 ? " exactly, with nothing left over."
                    : ", remainder " + n(v % d) + "."));
        };
    }

    /** The remainders after dividing by each number. */
    static Explainer remainders(Source source, long... ds) {
        return (f, out) -> {
            long v = source.read(f, out);
            StringJoiner j = new StringJoiner("; ");
            for (long d : ds) j.add(n(v) + " ÷ " + d + " leaves " + v % d);
            out.has(j.toString().replace(n(v) + " ÷ ", "÷ "));
            out.line(j + ".");
        };
    }

    /** Divides the number by each of its own digits. */
    static Explainer byEachDigit(Source source) {
        return (f, out) -> {
            long v = source.read(f, out);
            StringJoiner j = new StringJoiner("; ");
            for (long d : new TreeSet<>(Long.toString(v).chars().mapToObj(c -> (long) (c - '0')).toList())) {
                if (d != 0) j.add("÷ " + d + (v % d == 0 ? " ✓" : " leaves " + v % d));
            }
            out.has(j.toString().contains("leaves") ? "not every digit divides it" : "every digit divides it");
            out.line("Dividing " + n(v) + " by each digit (0s skipped): " + j + ".");
        };
    }

    /** Zuckerman: divides by its digits multiplied together. */
    static Explainer byDigitProduct(Source source) {
        return (f, out) -> {
            long v = source.read(f, out);
            long product = 1;
            StringJoiner j = new StringJoiner(" × ");
            for (char c : Long.toString(v).toCharArray()) { product *= c - '0'; j.add(String.valueOf(c)); }
            out.line("Its digits multiplied: " + j + " = " + n(product) + ".");
            out.has(product == 0 ? "digit product 0" : "÷ " + n(product) + (v % product == 0 ? " exactly" : " leaves " + n(v % product)));
            out.line(product == 0 ? "A 0 makes that 0, and nothing divides by 0."
                    : n(v) + " ÷ " + n(product) + " = " + n(v / product) + (v % product == 0 ? " exactly." : ", remainder " + n(v % product) + "."));
        };
    }

    /** Reverse multiple: the number backwards, then the number divided by that. */
    static Explainer byReverse(Source source) {
        return (f, out) -> {
            long v = source.read(f, out);
            long r = NumberSets.reverse(v);
            out.line("Backwards it is " + n(r) + ".");
            out.has(r == v || r == 0 ? "backwards " + n(r) : "÷ " + n(r) + (v % r == 0 ? " exactly" : " leaves " + n(v % r)));
            if (r == v || r == 0) out.line(r == 0 ? "That is 0, which nothing divides by." : "That's the same number, which doesn't count.");
            else out.line(n(v) + " ÷ " + n(r) + " = " + n(v / r) + (v % r == 0 ? " exactly." : ", remainder " + n(v % r) + "."));
        };
    }

    /** Harshad: divides by its own digit sum. */
    static Explainer byDigitSum(Source source) {
        return (f, out) -> {
            long v = source.read(f, out);
            int sum = NumberSets.digitSum(v);
            List<Integer> ds = new ArrayList<>();
            for (char ch : Long.toString(Math.abs(v)).toCharArray()) ds.add(ch - '0');
            out.line("Add up its digits: " + sum(ds) + ".");
            out.has(sum == 0 ? "digit sum 0" : "÷ " + sum + (v % sum == 0 ? " exactly" : " leaves " + n(v % sum)));
            if (sum > 0) out.line(n(v) + " ÷ " + sum + " = " + n(v / sum) + (v % sum == 0 ? " exactly." : ", remainder " + n(v % sum) + "."));
        };
    }

    /** The k-th root: √1,521 = 39, or falls between two whole roots. */
    static Explainer root(Source source, int k) {
        return (f, out) -> {
            long v = source.intro(f, out);
            long r = Math.round(Math.pow(v, 1.0 / k));
            while (r > 0 && pow(r, k) > v) r--;
            while (pow(r + 1, k) <= v) r++;
            String name = k == 2 ? "square root" : k == 3 ? "cube root" : ordinal(k) + " root";
            out.has(pow(r, k) == v ? n(r) + power(k) : "between " + n(r) + power(k) + " and " + n(r + 1) + power(k));
            if (pow(r, k) == v) {
                out.line("Its " + name + " is exactly " + n(r) + ": " + n(r) + power(k) + " = " + n(v) + ".");
            } else {
                out.line("Its " + name + " isn't a whole number: " + n(r) + power(k) + " = " + n(pow(r, k)) + " and "
                        + n(r + 1) + power(k) + " = " + n(pow(r + 1, k)) + ", and " + n(v) + " falls between them.");
            }
        };
    }

    private static long pow(long base, int k) {
        long result = 1;
        for (int i = 0; i < k; i++) result *= base;
        return result;
    }

    /** A power of the base: 65,536 = 2¹⁶, or between two powers. */
    static Explainer powerOf(Source source, int base) {
        return (f, out) -> {
            long v = source.intro(f, out);
            long p = 1;
            int e = 0;
            while (p * base <= v) { p *= base; e++; }
            out.need("a power of " + base);
            out.has(v == 0 ? "0" : p == v ? base + power(e) : "between " + base + power(e) + " and " + base + power(e + 1));
            if (v == 0) out.line("0 isn't a power of " + base + ".");
            else if (p == v) out.line(n(v) + " = " + base + power(e) + ", a power of " + base + ".");
            else out.line(n(v) + " falls between " + base + power(e) + " = " + n(p) + " and " + base + power(e + 1)
                    + " = " + n(p * base) + ".");
        };
    }

    /** Writes the number in binary and counts its 1s. */
    static Explainer binary(Source source) {
        return (f, out) -> {
            long v = source.intro(f, out);
            out.has(word(Long.bitCount(v)) + " 1" + (Long.bitCount(v) == 1 ? "" : "s") + " in binary");
            out.line("In binary (base 2), " + n(v) + " is " + Long.toBinaryString(v) + ", with " + word(Long.bitCount(v))
                    + " 1" + (Long.bitCount(v) == 1 ? "" : "s") + ".");
        };
    }

    /** The members of a set closest to the number, from a BitSet (whole numbers that belong). */
    static Explainer inSet(Source source, BitSet set) {
        return near(source, v -> v > 0 ? set.previousSetBit((int) Math.min(v - 1, Integer.MAX_VALUE)) : -1,
                v -> v + 1 <= Integer.MAX_VALUE ? set.nextSetBit((int) v + 1) : -1, v -> v <= Integer.MAX_VALUE && set.get((int) v));
    }

    /** The members of a set closest to the number, from a list of the values that belong. */
    static Explainer inSet(Source source, Collection<Long> values) {
        NavigableSet<Long> sorted = new TreeSet<>(values);
        return near(source, v -> orMinus(sorted.lower(v)), v -> orMinus(sorted.higher(v)), sorted::contains);
    }

    /** The members closest to the number, found by testing the numbers next to it one by one. */
    static Explainer inSet(Source source, LongPredicate test) {
        int reach = 2_000_000;
        return near(source, v -> {
            for (long x = v - 1; x >= 0 && x >= v - reach; x--) if (test.test(x)) return x;
            return -1;
        }, v -> {
            for (long x = v + 1; x <= v + reach; x++) if (test.test(x)) return x;
            return -1;
        }, test);
    }

    private static long orMinus(Long value) {
        return value == null ? -1 : value;
    }

    private static Explainer near(Source source, java.util.function.LongUnaryOperator below,
                                  java.util.function.LongUnaryOperator above, LongPredicate member) {
        return (f, out) -> {
            long v = source.intro(f, out);
            long lo = below.applyAsLong(v), hi = above.applyAsLong(v);
            List<String> sides = new ArrayList<>();
            if (lo >= 0) sides.add(n(lo) + " below");
            if (hi >= 0) sides.add(n(hi) + " above");
            String around = String.join(" and ", sides);
            out.has(member.test(v) ? n(v) + ", on the list" : n(v) + ", not on the list");
            if (member.test(v)) {
                out.line(n(v) + " is one of the numbers that fit" + (sides.isEmpty() ? ", the only one."
                        : " (the nearest others are " + around + ")."));
            } else {
                out.line(n(v) + " isn't one of the numbers that fit." + (sides.isEmpty() ? "" : " The nearest that do: " + around + "."));
            }
        };
    }

    // ---------- Decimals, and one-off sentences ----------

    /** The decimals as cents, with both decimal digits. */
    static Explainer decimals() {
        return (f, out) -> {
            out.markRange(f.len() - 2, f.len());
            out.has(String.format(Locale.US, "decimals .%02d", f.dec()));
            out.line(String.format(Locale.US, "The decimals (after the point) are .%02d: the first decimal is %d and the second is %d.",
                    f.dec(), f.tenths(), f.hundredthsDigit()));
        };
    }

    /** The whole part and the decimals side by side, as two numbers. */
    static Explainer wholeAndDecimals() {
        return (f, out) -> {
            out.markRange(0, f.len() - 2).markOther(f.len() - 2, f.len());
            out.has(String.format(Locale.US, "whole part %s, decimals .%02d", n(f.whole()), f.dec()));
            out.line(String.format(Locale.US, "The whole part is %s and the decimals are .%02d (%d as a number).",
                    n(f.whole()), f.dec(), f.dec()));
        };
    }

    /**
     * The whole part's last two digits against the decimals, for rules like "the decimals
     * repeat the whole part's last two digits".
     */
    static Explainer lastTwoAndDecimals() {
        return (f, out) -> {
            int w = wholeDigits(f);
            out.markRange(Math.max(0, w - 2), w).markOther(w, f.len());
            out.has(String.format(Locale.US, "ends %s, decimals .%02d", f.digits().substring(Math.max(0, w - 2), w), f.dec()));
            out.line(String.format(Locale.US, "The whole part ends in %s and the decimals are .%02d.",
                    f.digits().substring(Math.max(0, w - 2), w), f.dec()));
        };
    }

    /** The first digit against the decimals, for "the decimals are the first digit twice". */
    static Explainer firstAndDecimals() {
        return (f, out) -> {
            out.mark(0).markOther(f.len() - 2, f.len());
            out.has(String.format(Locale.US, "first digit %d, decimals .%02d", f.first(), f.dec()));
            out.line(String.format(Locale.US, "The first digit is %d and the decimals are .%02d.", f.first(), f.dec()));
        };
    }

    // ---------- The leading digit ----------

    /** The first digit against the smallest of all the others ("Underdog lead"). */
    static Explainer smallestFirst() {
        return (f, out) -> {
            showDigits(f, out);
            int rest = 10;
            for (int i = 1; i < f.len(); i++) rest = Math.min(rest, f.digit(i));
            out.mark(0);
            out.has("first " + f.first() + ", the rest at least " + rest);
            out.line("The first digit is " + f.first() + "; the smallest of all the others is " + rest + ".");
        };
    }

    /** Every copy of the first digit, highlighted and counted ("Says it, means it"). */
    static Explainer leaderCount() {
        return (f, out) -> {
            showDigits(f, out);
            int k = f.first(), c = f.count(k);
            for (int i = 0; i < f.len(); i++) if (f.digit(i) == k) out.mark(i);
            out.has("first digit " + k + ", " + times(c, k) + " in all");
            out.line("The first digit is " + k + ", and there " + (c == 1 ? "is " : "are ") + times(c, k) + " in all (highlighted).");
        };
    }

    /** The first digit and the run of one digit right after it ("Head count"). */
    static Explainer leaderRun() {
        return (f, out) -> {
            showDigits(f, out);
            int n = f.first(), run = 0;
            if (f.len() > 1) { run = 1; while (1 + run < f.len() && f.digit(1 + run) == f.digit(1)) run++; }
            out.mark(0).markOther(1, 1 + run);
            out.has("first " + n + ", then " + (run == 0 ? "nothing" : times(run, f.digit(1))));
            out.line("The first digit is " + n + (run == 0 ? ", and nothing follows it."
                    : run == 1 ? "; after it comes one " + f.digit(1) + " (highlighted)."
                    : "; after it come " + times(run, f.digit(1)) + " in a row (highlighted)."));
        };
    }

    /** The first few digits, as many as the first digit says ("Launch countdown"). */
    static Explainer leaderCountdown() {
        return (f, out) -> {
            showDigits(f, out);
            int to = Math.min(Math.max(f.first(), 1), f.len());
            out.markRange(0, to);
            out.has("first " + digitWords(to) + ": " + spaced(f, 0, to));
            out.line("The first digit is " + f.first() + ", so look at the first " + digitWords(to) + ": " + spaced(f, 0, to) + ".");
        };
    }

    /** Finds a phone keypad column or diagonal in the digits ("Phone line"). */
    static Explainer phoneLine() {
        return (f, out) -> {
            showDigits(f, out);
            int at = GameCategories.phoneLineAt(f.digits());
            out.need("147, 258, 369, 159 or 357 (either way round)");
            out.has(at >= 0 ? f.digits().substring(at, at + 3) : "none of them");
            out.line("On a phone keypad (1 2 3 / 4 5 6 / 7 8 9) the columns are 147, 258, 369 and the diagonals 159, 357.");
            if (at >= 0) {
                out.markRange(at, at + 3);
                out.line(f.digits().substring(at, at + 3) + " is one of them, starting at the " + ordinal(at + 1) + " digit (highlighted).");
            } else {
                out.line("None of them appears, either way round.");
            }
        };
    }

    // ---------- The middle digit ----------

    /** Shows the middle digit, or says the number has none (an even number of digits, or under five). */
    private static boolean showMiddle(RollFacts f, Explainer.Steps out) {
        showDigits(f, out);
        if (RollFacts.middle(f) < 0) {
            out.has("no middle digit (" + digitWords(f.len()) + ")");
            out.line("It has " + digitWords(f.len()) + ", so there's no single middle digit (the rule needs five, seven or nine).");
            return false;
        }
        out.mark(RollFacts.middle(f));
        return true;
    }

    /** The middle digit against the biggest of all the others ("Center stage"). */
    static Explainer middleBiggest() {
        return (f, out) -> {
            if (!showMiddle(f, out)) return;
            int m = RollFacts.middle(f), rest = -1;
            for (int i = 0; i < f.len(); i++) if (i != m) rest = Math.max(rest, f.digit(i));
            out.has("middle " + f.digit(m) + ", the rest at most " + rest);
            out.line("The middle digit is " + f.digit(m) + "; the biggest of all the others is " + rest + ".");
        };
    }

    /** The middle digit and every 0 ("Donut"). */
    static Explainer middleZero() {
        return (f, out) -> {
            if (!showMiddle(f, out)) return;
            for (int i = 0; i < f.len(); i++) if (f.digit(i) == 0) out.markOther(i, i + 1);
            int c = f.count(0);
            out.has("middle " + f.digit(RollFacts.middle(f)) + ", " + (c == 0 ? "no 0s" : times(c, 0)));
            out.line("The middle digit is " + f.digit(RollFacts.middle(f)) + ", and the number has " + (c == 0 ? "no 0s" : times(c, 0)) + ".");
        };
    }

    /** The middle digit against the first and last ("Halfway house"). */
    static Explainer middleAverage() {
        return (f, out) -> {
            if (!showMiddle(f, out)) return;
            out.markOther(0, 1).markOther(f.len() - 1, f.len());
            int a = f.first(), b = f.last();
            out.has("ends " + a + " and " + b + ", middle " + f.digit(RollFacts.middle(f)));
            out.line("The first and last digits are " + a + " and " + b + "; halfway between them is "
                    + ((a + b) % 2 == 0 ? String.valueOf((a + b) / 2) : (a + b) / 2 + ".5")
                    + ". The middle digit is " + f.digit(RollFacts.middle(f)) + ".");
        };
    }

    /** The digits either side of the middle, added up ("See-saw"). */
    static Explainer middleBalance() {
        return (f, out) -> {
            if (!showMiddle(f, out)) return;
            int m = RollFacts.middle(f), left = 0, right = 0;
            List<String> l = new ArrayList<>(), r = new ArrayList<>();
            for (int i = 0; i < m; i++) { left += f.digit(i); l.add(String.valueOf(f.digit(i))); }
            for (int i = m + 1; i < f.len(); i++) { right += f.digit(i); r.add(String.valueOf(f.digit(i))); }
            out.has("left " + left + ", right " + right);
            out.line("Left of the middle: " + String.join(" + ", l) + " = " + left + ".");
            out.line("Right of the middle: " + String.join(" + ", r) + " = " + right + ".");
        };
    }

    /** The middle five digits ("Heart of five"). */
    static Explainer middleFive() {
        return (f, out) -> {
            if (!showMiddle(f, out)) return;
            int m = RollFacts.middle(f);
            if (f.len() < 7) {
                out.line("It needs seven or nine digits.");
                return;
            }
            out.markRange(m - 2, m + 3);
            out.has("middle five " + spaced(f, m - 2, m + 3));
            out.line("The middle five digits are " + spaced(f, m - 2, m + 3) + ".");
        };
    }

    /** The middle three digits ("Triple heart"). */
    static Explainer middleThree() {
        return (f, out) -> {
            if (!showMiddle(f, out)) return;
            int m = RollFacts.middle(f);
            out.markRange(m - 1, m + 2);
            out.has("middle three " + spaced(f, m - 1, m + 2));
            out.line("The middle three digits are " + spaced(f, m - 1, m + 2) + ".");
        };
    }

    // ---------- The last digit ----------

    /** The last digit against the smallest of all the others ("Underdog finish"). */
    static Explainer smallestLast() {
        return (f, out) -> {
            showDigits(f, out);
            int rest = 10;
            for (int i = 0; i < f.len() - 1; i++) rest = Math.min(rest, f.digit(i));
            out.mark(f.len() - 1);
            out.has("last " + f.last() + ", the rest at least " + rest);
            out.line("The last digit is " + f.last() + "; the smallest of all the others is " + rest + ".");
        };
    }

    /** Every copy of the last digit, highlighted and counted ("Means what it says"). */
    static Explainer lastCount() {
        return (f, out) -> {
            showDigits(f, out);
            int k = f.last(), c = f.count(k);
            for (int i = 0; i < f.len(); i++) if (f.digit(i) == k) out.mark(i);
            out.has("last digit " + k + ", " + times(c, k) + " in all");
            out.line("The last digit is " + k + ", and there " + (c == 1 ? "is " : "are ") + times(c, k) + " in all (highlighted).");
        };
    }

    /** The last digit and the run of one digit right before it ("Tail count"). */
    static Explainer lastRun() {
        return (f, out) -> {
            showDigits(f, out);
            int end = f.len() - 1, run = 0;
            if (end > 0) { run = 1; while (end - 1 - run >= 0 && f.digit(end - 1 - run) == f.digit(end - 1)) run++; }
            out.mark(end).markOther(end - run, end);
            out.has("last " + f.last() + ", before it " + (run == 0 ? "nothing" : times(run, f.digit(end - 1))));
            out.line("The last digit is " + f.last() + (run == 0 ? ", and nothing comes before it."
                    : run == 1 ? "; before it comes one " + f.digit(end - 1) + " (highlighted)."
                    : "; before it come " + times(run, f.digit(end - 1)) + " in a row (highlighted)."));
        };
    }

    /** The last few digits, as many as the last digit says ("Count to the end"). */
    static Explainer lastCountUp() {
        return (f, out) -> {
            showDigits(f, out);
            int k = Math.min(Math.max(f.last(), 1), f.len());
            out.markRange(f.len() - k, f.len());
            out.has("last " + digitWords(k) + ": " + spaced(f, f.len() - k, f.len()));
            out.line("The last digit is " + f.last() + ", so look at the last " + digitWords(k) + ": " + spaced(f, f.len() - k, f.len()) + ".");
        };
    }

    /** The last three digits, with the sum of the first two ("Fibonacci finish"). */
    static Explainer lastSum() {
        return (f, out) -> {
            showDigits(f, out);
            int n = f.len();
            if (n < 3) { out.line("It has fewer than three digits."); return; }
            int a = f.digit(n - 3), b = f.digit(n - 2);
            out.markRange(n - 3, n - 1).markOther(n - 1, n);
            out.has(a + " + " + b + " = " + (a + b) + ", last digit " + f.last());
            out.line("The two digits before the last add up to " + a + " + " + b + " = " + (a + b) + "; the last digit is " + f.last() + ".");
        };
    }

    /** The odd digits highlighted, to show whether the last digit stands alone ("Last of its kind"). */
    static Explainer lastParity() {
        return (f, out) -> {
            showDigits(f, out);
            int odd = 0;
            for (int i = 0; i < f.len(); i++) if (f.digit(i) % 2 == 1) { out.mark(i); odd++; }
            out.has(word(odd) + " odd, last digit " + (f.last() % 2 == 1 ? "odd" : "even"));
            out.line("It has " + odd + " odd digit" + (odd == 1 ? "" : "s") + " (highlighted) and " + (f.len() - odd)
                    + " even; the last digit, " + f.last() + ", is " + (f.last() % 2 == 1 ? "odd." : "even."));
        };
    }

    /** Adds the decimals in the second colour, for rules that test the decimals too. */
    static Explainer andTheDecimals() {
        return (f, out) -> out.markOther(f.len() - 2, f.len());
    }

    /** The whole part, highlighting only its last k digits: "ends in 999". */
    static Explainer wholeEnding(int k) {
        return (f, out) -> {
            int w = wholeDigits(f);
            out.markRange(Math.max(0, w - k), w);
            out.has("whole part ends " + f.digits().substring(Math.max(0, w - k), w));
            out.line("The whole part is " + n(f.whole()) + ", ending in " + f.digits().substring(Math.max(0, w - k), w) + ".");
        };
    }

    /** The whole part cut into two equal blocks, one colour each: 845 | 845. */
    static Explainer wholeHalves() {
        return (f, out) -> {
            int w = wholeDigits(f);
            if (w % 2 != 0) {
                out.markRange(0, w);
                out.has("odd number of whole digits");
                out.line("The whole part, " + n(f.whole()) + ", has " + digitWords(w) + ", which can't split into two equal blocks.");
                return;
            }
            out.markRange(0, w / 2).markOther(w / 2, w);
            out.has("blocks " + spaced(f, 0, w / 2).replace(" ", "") + " | " + spaced(f, w / 2, w).replace(" ", ""));
            out.line("The whole part's digits in two blocks: " + spaced(f, 0, w / 2) + " | " + spaced(f, w / 2, w) + ".");
        };
    }

    /** The end digits in one colour, everything between them in the other: 7 | 9 9 9 9 | 7. */
    static Explainer frame() {
        return (f, out) -> {
            out.mark(0).mark(f.len() - 1).markOther(1, f.len() - 1);
            out.has("ends " + f.first() + " and " + f.last() + ", inside " + spaced(f, 1, f.len() - 1).replace(" ", ""));
            out.line("The ends are " + f.first() + " and " + f.last() + "; in between: " + spaced(f, 1, f.len() - 1) + ".");
        };
    }

    /** The two digits beside the decimal point: the last whole digit and the first decimal. */
    static Explainer besidePoint() {
        return (f, out) -> {
            int last = f.len() - 3;
            out.mark(last).markOther(last + 1, last + 2);
            out.has(f.digit(last) + " | " + f.digit(last + 1) + " either side of the point");
            out.line("The last digit before the point is " + f.digit(last)
                    + ", and the first digit after it is " + f.digit(last + 1) + ".");
        };
    }

    /**
     * One sentence worked out from the roll, for rules too particular to share an explainer:
     * {@code Why.say(f -> "12² = " + 12 * 12)}. The function builds the text when it runs.
     */
    static Explainer say(Function<RollFacts, String> sentence) {
        return (f, out) -> out.line(sentence.apply(f));
    }

    /** The number as money-style text without its sign, from hundredths: 123456 → 1,234.56. */
    static String cents(long hundredths) {
        return String.format(Locale.US, "%,d.%02d", hundredths / 100, hundredths % 100);
    }

    /** How far the number (ignoring the sign) is from a target, given in hundredths. */
    static Explainer distanceFrom(long targetHundredths) {
        return (f, out) -> out.has(cents(Math.abs(f.abs() - targetHundredths)) + " from " + cents(targetHundredths))
                .line("Ignoring the sign, it is " + size(f) + ", which is "
                + cents(Math.abs(f.abs() - targetHundredths)) + " away from " + cents(targetHundredths) + ".");
    }

    // ---------- One-off rules ----------

    /** Just the number the rule reads (a whole number, the whole part, or all the digits). */
    static Explainer intro(Source source) {
        return (f, out) -> source.intro(f, out);
    }

    /** How far the number is from the nearest round multiple of step (1,000, 10,000 ...). */
    static Explainer nearestMultiple(long step) {
        return (f, out) -> {
            long unit = step * 100;   // in hundredths
            long nearest = Math.round((double) f.abs() / unit) * unit;
            out.has(cents(Math.abs(f.abs() - nearest)) + " from " + cents(nearest));
            out.line("Ignoring the sign, it is " + size(f) + ". The nearest round " + n(step) + " is " + cents(nearest)
                    + ", which is " + cents(Math.abs(f.abs() - nearest)) + " away.");
        };
    }

    /** Multiplies the digits together again and again until one digit is left. */
    static Explainer persistence() {
        return (f, out) -> {
            StringJoiner chain = new StringJoiner(" → ");
            String digits = f.digits();
            chain.add(digits);
            int rounds = 0;
            while (digits.length() > 1) {
                long product = 1;
                for (char c : digits.toCharArray()) product *= c - '0';
                digits = Long.toString(product);
                chain.add(digits);
                rounds++;
            }
            out.line("Multiplying the digits together each round: " + chain + ".");
            out.has(word(rounds) + " round" + (rounds == 1 ? "" : "s"));
            out.line("That took " + word(rounds) + " round" + (rounds == 1 ? "" : "s") + ".");
        };
    }

    /** The phone keypad moves a chess knight can make, digit to digit. */
    static Explainer knightMoves() {
        String[] moves = {"46", "68", "79", "48", "039", "", "017", "26", "13", "24"};   // from each digit
        return (f, out) -> {
            StringJoiner j = new StringJoiner(", ");
            for (int i = 1; i < f.len(); i++) {
                int a = f.digit(i - 1), b = f.digit(i);
                boolean ok = moves[a].indexOf((char) ('0' + b)) >= 0;
                if (!ok) out.mark(i);
                j.add(a + "→" + b + (ok ? " ✓" : " ✗"));
            }
            out.line("On a phone keypad (1 2 3 / 4 5 6 / 7 8 9 / 0), a knight jumps two keys one way and one key the other.");
            out.has(j.toString().contains("✗") ? "a move no knight makes" : "every move a knight move");
            out.line("Move by move: " + j + ".");
        };
    }

    /** The n-th prime: 2 is the 1st, 3 the 2nd ... */
    static long nthPrime(int n) {
        long p = 1;
        for (int found = 0; found < n; ) if (isPrime(++p)) found++;
        return n < 1 ? 0 : p;
    }

    /** The n-th Fibonacci number, with F1 = F2 = 1. */
    static long nthFibonacci(int n) {
        long a = 0, b = 1;
        for (int i = 0; i < n; i++) {
            long next = a + b;
            a = b;
            b = next;
        }
        return a;
    }
}
