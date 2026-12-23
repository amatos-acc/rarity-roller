package com.alexander.roller.rarity;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.StringJoiner;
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

    // ---------- Small helpers for the digit explainers ----------

    private static final String[] WORDS = {"no", "one", "two", "three", "four", "five", "six", "seven", "eight"};

    /** A count in words: 3 → "three" (bigger numbers stay as digits). */
    static String word(int count) {
        return count < WORDS.length ? WORDS[count] : String.valueOf(count);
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
            out.line("Add up its digits: " + sum + " = " + f.sum() + ".");
        };
    }

    /** Finds every copy of one digit and highlights them. */
    static Explainer count(int digit) {
        return (f, out) -> {
            showDigits(f, out);
            for (int i = 0; i < f.len(); i++) if (f.digit(i) == digit) out.mark(i);
            int c = f.count(digit);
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
            out.line("That's " + word(present.size()) + " different digit" + (present.size() == 1 ? "" : "s") + ".");
            int top = present.get(0);
            for (int i = 0; i < f.len(); i++) if (f.digit(i) == top) out.mark(i);
        };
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
                        found.add(f.digits().substring(start, i));
                        out.markRange(start, i);
                    }
                    start = i;
                }
            }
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
            out.line(k == 1 ? "It starts with " + f.first() + "."
                    : "The first " + word(to) + " digits are " + spaced(f, 0, to) + ".");
        };
    }

    /** Highlights the last k digits. */
    static Explainer finish(int k) {
        return (f, out) -> {
            showDigits(f, out);
            int from = Math.max(0, f.len() - k);
            out.markRange(from, f.len());
            out.line(k == 1 ? "It ends with " + f.last() + "."
                    : "The last " + word(f.len() - from) + " digits are " + spaced(f, from, f.len()) + ".");
        };
    }

    /** Highlights the first k and the last k digits. */
    static Explainer ends(int k) {
        return (f, out) -> {
            showDigits(f, out);
            int to = Math.min(k, f.len()), from = Math.max(0, f.len() - k);
            out.markRange(0, to).markRange(from, f.len());
            out.line(k == 1 ? "It starts with " + f.first() + " and ends with " + f.last() + "."
                    : "It starts " + spaced(f, 0, to) + " and ends " + spaced(f, from, f.len()) + ".");
        };
    }

    /** Splits the digits into two halves and adds each one up. */
    static Explainer halves() {
        return (f, out) -> {
            showDigits(f, out);
            if (f.len() % 2 != 0) {
                out.line("There are " + word(f.len()) + " digits, an odd number, so they can't split into two equal halves.");
                return;
            }
            int h = f.len() / 2, first = 0, second = 0;
            for (int i = 0; i < h; i++) { first += f.digit(i); second += f.digit(i + h); }
            out.markRange(0, h);
            out.line("First half: " + spaced(f, 0, h) + " (adds up to " + first + ").");
            out.line("Second half: " + spaced(f, h, f.len()) + " (adds up to " + second + ").");
        };
    }

    /** Reads the digits in pairs: 14 | 15 | 42 | 69. */
    static Explainer pairs() {
        return (f, out) -> {
            StringJoiner j = new StringJoiner(" | ");
            for (int i = 0; i < f.len(); i += 2) j.add(f.digits().substring(i, Math.min(i + 2, f.len())));
            out.line("Read in pairs: " + j + ".");
        };
    }

    /** Reads the digits in pairs and adds each pair up. */
    static Explainer pairSums() {
        return pairs().then((f, out) -> {
            StringJoiner j = new StringJoiner(", ");
            for (int i = 0; i + 1 < f.len(); i += 2) {
                j.add(f.digit(i) + " + " + f.digit(i + 1) + " = " + (f.digit(i) + f.digit(i + 1)));
            }
            out.line("Each pair added up: " + j + ".");
        });
    }

    /** Cuts the digits into blocks of p, to show a repeating pattern: 621 | 621 | 6. */
    static Explainer period(int p) {
        return (f, out) -> {
            StringJoiner j = new StringJoiner(" | ");
            for (int i = 0; i < f.len(); i += p) j.add(f.digits().substring(i, Math.min(i + p, f.len())));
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
            out.line("Every other digit from the 1st (highlighted): " + odd + ".");
            out.line("Every other digit from the 2nd: " + even + ".");
        };
    }

    /** The whole part's comma groups: 245,246 → 245 and 246. */
    static Explainer groups() {
        return (f, out) -> {
            String[] parts = n(f.whole()).split(",");
            out.markRange(0, wholeDigits(f));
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
            out.line("Its digits forwards: " + String.join(" ", w.split("")) + "; backwards: "
                    + String.join(" ", new StringBuilder(w).reverse().toString().split("")) + ".");
        };
    }

    /** Finds k digits in a row that read the same both ways. */
    static Explainer palindromeInside(int k) {
        return (f, out) -> {
            showDigits(f, out);
            for (int start = 0; start + k <= f.len(); start++) {
                boolean same = true;
                for (int i = 0; i < k / 2 && same; i++) same = f.digit(start + i) == f.digit(start + k - 1 - i);
                if (same) {
                    out.markRange(start, start + k);
                    out.line("These " + word(k) + " in a row read the same both ways: " + spaced(f, start, start + k) + ".");
                    return;
                }
            }
            out.line("No " + word(k) + " digits in a row read the same both ways.");
        };
    }

    /** Finds a digit with the same digit on both sides, like 393. */
    static Explainer sandwich() {
        return (f, out) -> {
            showDigits(f, out);
            for (int i = 0; i + 2 < f.len(); i++) {
                if (f.digit(i) == f.digit(i + 2)) {
                    out.markRange(i, i + 3);
                    out.line(spaced(f, i, i + 3) + ": the " + f.digit(i + 1) + " has a " + f.digit(i) + " on both sides.");
                    return;
                }
            }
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
}
