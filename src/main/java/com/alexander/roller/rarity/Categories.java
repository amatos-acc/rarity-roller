package com.alexander.roller.rarity;

import static com.alexander.roller.rarity.Theme.*;

import java.util.ArrayList;
import java.util.BitSet;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.function.Predicate;

/**
 * THE list of rarity categories. This is the one file to edit to add, remove or
 * rename a category. After changing a rule, re-run OddsCalculator so the odds
 * (and therefore tiers) are recomputed.
 *
 * <p>Tiers are never written here: they come from each category's exact odds.
 */
public final class Categories {

    public static final List<Category> ALL = Collections.unmodifiableList(new Categories().build());

    private final List<Category> list = new ArrayList<>();
    private final Set<Long> famousBothSigns = new HashSet<>();

    private Categories() {}

    // ------------------------------------------------------------------ helpers

    /** A category whose rule ignores the sign. */
    private void add(Theme theme, String id, String name, String description, String example,
                     Predicate<RollFacts> rule) {
        list.add(new Category(id, theme, name, description, example, false, rule));
    }

    /** A category whose rule depends on the sign. */
    private void addSigned(Theme theme, String id, String name, String description, String example,
                           Predicate<RollFacts> rule) {
        list.add(new Category(id, theme, name, description, example, true, rule));
    }

    /** A whole number (.00) that belongs to the given set. */
    private void whole(Theme theme, String id, String name, String description, String example, BitSet set) {
        add(theme, id, name, description, example,
                f -> f.isWhole() && set.get((int) f.whole()));
    }

    /** Exactly one value, positive or negative: e.g. 3.14 or -3.14. */
    private void famous(String id, String name, String description, String value) {
        long v = Math.abs(Category.parse(value));
        famousBothSigns.add(v);
        add(FAMOUS, id, name, description, value, f -> f.abs() == v);
    }

    /** Exactly one signed value: e.g. only -273.15. */
    private void famousSigned(String id, String name, String description, String value) {
        long v = Category.parse(value);
        addSigned(FAMOUS, id, name, description, value, f -> f.hundredths() == v);
    }

    /** base to the power exp, for small whole numbers (9⁹ still fits easily in a long). */
    private static long power(int base, int exp) {
        long result = 1;
        for (int i = 0; i < exp; i++) result *= base;
        return result;
    }

    /** All the digits multiplied together (any 0 makes it 0). */
    private static long digitProduct(RollFacts f) {
        long product = 1;
        for (int i = 0; i < f.len(); i++) product *= f.digit(i);
        return product;
    }

    private static int reverse2(long twoDigits) {
        return (int) ((twoDigits % 10) * 10 + twoDigits / 10);
    }

    // ------------------------------------------------------------------ the list

    private List<Category> build() {
        signAndSize();
        decimals();
        digitPatterns();
        digitMix();
        divisibility();
        roundNumbers();
        math();
        famousNumbers();
        return list;
    }

    private void signAndSize() {
        addSigned(SIGN_AND_SIZE, "below-zero", "Below zero", "Any negative roll", "-5,210.33",
                f -> f.negative());
        addSigned(SIGN_AND_SIZE, "sunny-side", "Sunny side", "Any positive roll", "5,210.33",
                f -> !f.negative() && f.abs() > 0);
        add(SIGN_AND_SIZE, "six-figures", "Six figures", "Whole part of 100,000 or more", "482,019.55",
                f -> f.whole() >= 100_000);
        add(SIGN_AND_SIZE, "high-roller", "High roller", "At least 500,000 away from zero", "731,204.18",
                f -> f.whole() >= 500_000);
        add(SIGN_AND_SIZE, "upper-deck", "Upper deck", "At least 750,000 away from zero", "812,640.09",
                f -> f.whole() >= 750_000);
        add(SIGN_AND_SIZE, "ground-floor", "Ground floor", "Less than 250,000 away from zero", "143,002.71",
                f -> f.whole() < 250_000);
        add(SIGN_AND_SIZE, "five-figures", "Five figures or fewer", "Less than 100,000 away from zero", "84,310.27",
                f -> f.whole() < 100_000);
        add(SIGN_AND_SIZE, "small-fry", "Small fry", "Less than 10,000 away from zero", "7,402.18",
                f -> f.whole() < 10_000);
        add(SIGN_AND_SIZE, "hundreds-club", "Hundreds club", "Less than 1,000 away from zero", "-512.64",
                f -> f.whole() < 1_000);
        add(SIGN_AND_SIZE, "double-digits", "Double digits", "Less than 100 away from zero", "56.03",
                f -> f.whole() < 100);
        add(SIGN_AND_SIZE, "tiny", "Tiny", "Between -10 and 10", "-4.27",
                f -> f.whole() < 10);
        addSigned(SIGN_AND_SIZE, "just-below-zero", "Just below zero", "Between -1 and 0", "-0.37",
                f -> f.negative() && f.whole() == 0);
        addSigned(SIGN_AND_SIZE, "just-above-zero", "Just above zero", "Between 0 and 1", "0.37",
                f -> !f.negative() && f.whole() == 0 && f.abs() > 0);
        add(SIGN_AND_SIZE, "near-halfway", "Near halfway", "Within 500 of 500,000 or -500,000", "-500,412.80",
                f -> f.abs() >= 49_950_000 && f.abs() <= 50_050_000);
        add(SIGN_AND_SIZE, "bullseye", "Bullseye", "Within 1 of 500,000 or -500,000", "499,999.42",
                f -> f.abs() >= 49_999_900 && f.abs() <= 50_000_100);
        add(SIGN_AND_SIZE, "danger-zone", "Danger zone", "At least 990,000 away from zero", "993,415.07",
                f -> f.whole() >= 990_000);
        add(SIGN_AND_SIZE, "the-brink", "The brink", "At least 999,000 away from zero", "-999,402.61",
                f -> f.whole() >= 999_000);
        add(SIGN_AND_SIZE, "last-hundred", "Last hundred", "At least 999,900 away from zero", "999,951.20",
                f -> f.whole() >= 999_900);
        add(SIGN_AND_SIZE, "last-ten", "Last ten", "At least 999,990 away from zero", "-999,994.08",
                f -> f.whole() >= 999_990);
        add(SIGN_AND_SIZE, "final-step", "Final step", "At least 999,999 away from zero", "999,999.47",
                f -> f.whole() >= 999_999);
    }

    private void decimals() {
        add(DECIMALS, "whole-number", "Whole number", "Ends in .00", "82,310.00", f -> f.dec() == 0);
        add(DECIMALS, "exactly-half", "Exactly half", "Ends in .50", "1,204.50", f -> f.dec() == 50);
        add(DECIMALS, "so-close", "So close", "Ends in .99", "63,001.99", f -> f.dec() == 99);
        add(DECIMALS, "quarters", "Quarters", "Ends in .00, .25, .50 or .75", "3,019.75", f -> f.dec() % 25 == 0);
        add(DECIMALS, "nickel-and-dime", "Nickel and dime", "Decimals are a multiple of .05", "12,345.65",
                f -> f.dec() % 5 == 0);
        add(DECIMALS, "dimes-only", "Dimes only", "Second decimal is 0, like .30", "88,201.30",
                f -> f.dec() % 10 == 0);
        add(DECIMALS, "twin-decimals", "Twin decimals", "Both decimals the same, like .44", "4,512.44",
                f -> f.tenths() == f.hundredthsDigit());
        add(DECIMALS, "loose-change", "Loose change", "Decimals below .10", "52,118.06", f -> f.dec() < 10);
        add(DECIMALS, "almost-there", "Almost there", "Decimals of .90 or more", "-31,500.94", f -> f.dec() >= 90);
        add(DECIMALS, "big-spender", "Big spender", "Decimals of .50 or more", "7,120.83", f -> f.dec() >= 50);
        add(DECIMALS, "bargain", "Bargain", "Decimals below .50", "7,120.18", f -> f.dec() < 50);
        add(DECIMALS, "rising-finish", "Rising finish", "Second decimal bigger than the first, like .38", "60,215.38",
                f -> f.tenths() < f.hundredthsDigit());
        add(DECIMALS, "falling-finish", "Falling finish", "Second decimal smaller than the first, like .83", "60,215.83",
                f -> f.tenths() > f.hundredthsDigit());
        add(DECIMALS, "step-up", "Step up", "Decimals count up by one, like .45", "9,031.45",
                f -> f.hundredthsDigit() == f.tenths() + 1);
        add(DECIMALS, "step-down", "Step down", "Decimals count down by one, like .54", "9,031.54",
                f -> f.hundredthsDigit() == f.tenths() - 1);
        add(DECIMALS, "decimal-echo", "Decimal echo", "Decimals repeat the whole part's last two digits", "4,512.12",
                f -> f.whole() >= 10 && f.dec() == f.whole() % 100);
        add(DECIMALS, "mirror-decimal", "Mirror decimal", "Decimals reverse the whole part's last two digits", "512.21",
                f -> f.whole() >= 10 && f.dec() == reverse2(f.whole() % 100));
        add(DECIMALS, "self-aware", "Self-aware", "Decimals equal the sum of all the digits", "4,050.17",
                f -> f.dec() == f.sum());
        add(DECIMALS, "self-made", "Self-made", "The whole part equals the sum of all the digits", "12.45",
                f -> f.whole() == f.sum());
        add(DECIMALS, "twin-halves", "Twin halves", "The whole part and the decimals are the same, like 37.37", "37.37",
                f -> f.whole() == f.dec());
        add(DECIMALS, "flip-side", "Flip side", "The decimals are the whole part reversed, like 37.73", "37.73",
                f -> f.whole() >= 10 && f.whole() <= 99 && f.dec() == reverse2(f.whole()));
        add(DECIMALS, "square-root", "Square root", "The whole part is the decimals squared, like 144.12", "144.12",
                f -> f.whole() == (long) f.dec() * f.dec());
        BitSet fib = NumberSets.recurrence(0, 1);
        add(DECIMALS, "fibonacci-pair", "Fibonacci pair", "Both the whole part and the decimals are Fibonacci numbers",
                "6,765.34", f -> fib.get((int) f.whole()) && fib.get(f.dec()));
        BitSet pow2 = NumberSets.powersOf(2);
        add(DECIMALS, "power-couple", "Power couple", "Both the whole part and the decimals are powers of 2",
                "65,536.16", f -> pow2.get((int) f.whole()) && pow2.get(f.dec()));
        add(DECIMALS, "cube-root", "Cube root", "The whole part is the decimals cubed, like 1,728.12 (12³)", "1,728.12",
                f -> f.whole() == (long) f.dec() * f.dec() * f.dec());
        add(DECIMALS, "times-table", "Times table", "The whole part is the two decimal digits multiplied, like 56.78 (7 × 8)",
                "56.78", f -> f.hundredthsDigit() > 0 && f.tenths() > 0
                        && f.whole() == (long) f.tenths() * f.hundredthsDigit());
        add(DECIMALS, "power-play", "Power play",
                "The whole part is the first decimal digit to the power of the second, like 81.34 (3⁴)", "81.34",
                f -> f.hundredthsDigit() > 0 && f.tenths() > 0 && f.whole() == power(f.tenths(), f.hundredthsDigit()));
        add(DECIMALS, "sum-squared", "Sum squared", "The whole part is the sum of all the digits, squared, like 324.18",
                "324.18", f -> f.whole() > 0 && f.whole() == (long) f.sum() * f.sum());
    }

    private void digitPatterns() {
        add(DIGIT_PATTERNS, "doubles", "Doubles", "Two of the same digit side by side", "4,551.20",
                f -> f.longestRun() >= 2);
        add(DIGIT_PATTERNS, "hat-trick", "Hat trick", "Three of the same digit in a row", "4,555.12",
                f -> f.longestRun() >= 3);
        add(DIGIT_PATTERNS, "four-of-a-kind", "Four of a kind", "Four of the same digit in a row", "38,888.10",
                f -> f.longestRun() >= 4);
        add(DIGIT_PATTERNS, "high-five", "High five", "Five of the same digit in a row", "222,221.04",
                f -> f.longestRun() >= 5);
        add(DIGIT_PATTERNS, "six-pack", "Six pack", "Six of the same digit in a row", "-466,666.60",
                f -> f.longestRun() >= 6);
        add(DIGIT_PATTERNS, "seven-up", "Seven up", "Seven of the same digit in a row", "333,333.38",
                f -> f.longestRun() >= 7);
        add(DIGIT_PATTERNS, "repdigit", "Repdigit", "Every digit the same", "777.77",
                f -> f.distinct() == 1);
        String[] words = {"", "1s", "2s", "3s", "4s", "5s", "6s", "7s", "8s", "9s"};
        for (int k = 1; k <= 9; k++) {
            final int digit = k;
            String one = String.valueOf(k);
            add(DIGIT_PATTERNS, "all-" + k + "s", "All " + words[k],
                    "Every digit is a " + k + ", like " + one.repeat(3) + "." + one.repeat(2),
                    one.repeat(4) + "." + one.repeat(2),
                    f -> f.distinct() == 1 && f.first() == digit);
        }

        add(DIGIT_PATTERNS, "up-three", "Up three", "Three digits counting up in a row, like 345", "10,345.92",
                f -> f.longestUp() >= 3);
        add(DIGIT_PATTERNS, "climbing", "Climbing", "Four digits counting up in a row", "21,234.09",
                f -> f.longestUp() >= 4);
        add(DIGIT_PATTERNS, "staircase", "Staircase", "Five digits counting up in a row", "345,670.12",
                f -> f.longestUp() >= 5);
        add(DIGIT_PATTERNS, "escalator", "Escalator", "Six digits counting up in a row", "123,456.08",
                f -> f.longestUp() >= 6);
        add(DIGIT_PATTERNS, "skyscraper", "Skyscraper", "Seven digits counting up in a row", "123,456.70",
                f -> f.longestUp() >= 7);
        add(DIGIT_PATTERNS, "moonshot", "Moonshot", "Eight digits counting up: 123,456.78 or 234,567.89", "234,567.89",
                f -> f.longestUp() >= 8);
        add(DIGIT_PATTERNS, "down-three", "Down three", "Three digits counting down in a row, like 543", "10,543.92",
                f -> f.longestDown() >= 3);
        add(DIGIT_PATTERNS, "descending", "Descending", "Four digits counting down in a row", "-37,654.01",
                f -> f.longestDown() >= 4);
        add(DIGIT_PATTERNS, "countdown", "Countdown", "Five digits counting down in a row", "765,431.08",
                f -> f.longestDown() >= 5);
        add(DIGIT_PATTERNS, "freefall", "Freefall", "Six digits counting down in a row", "876,543.09",
                f -> f.longestDown() >= 6);
        add(DIGIT_PATTERNS, "avalanche", "Avalanche", "Seven digits counting down in a row", "876,543.20",
                f -> f.longestDown() >= 7);
        add(DIGIT_PATTERNS, "liftoff", "Liftoff", "Eight digits counting down, like 987,654.32", "765,432.10",
                f -> f.longestDown() >= 8);
        add(DIGIT_PATTERNS, "perfect-climb", "Perfect climb", "Every digit counts up, start to finish", "3,456.78",
                f -> f.longestUp() == f.len());
        add(DIGIT_PATTERNS, "perfect-countdown", "Perfect countdown", "Every digit counts down, start to finish", "-6,543.21",
                f -> f.longestDown() == f.len());
        for (int s = 1; s <= 4; s++) {
            final int start = s;
            StringBuilder ex = new StringBuilder();
            for (int i = 0; i < 6; i++) ex.append(start + i);
            String e = ex.toString();
            add(DIGIT_PATTERNS, "climb-from-" + s, "Climb from " + s,
                    "Every digit counts up, starting at " + s,
                    e.substring(0, 4) + "." + e.substring(4),
                    f -> f.first() == start && f.longestUp() == f.len());
        }
        for (int s = 9; s >= 5; s--) {
            final int start = s;
            StringBuilder ex = new StringBuilder();
            for (int i = 0; i < 5; i++) ex.append(start - i);
            String e = ex.toString();
            add(DIGIT_PATTERNS, "countdown-from-" + s, "Countdown from " + s,
                    "Every digit counts down, starting at " + s,
                    e.substring(0, 3) + "." + e.substring(3),
                    f -> f.first() == start && f.longestDown() == f.len());
        }
        add(DIGIT_PATTERNS, "double-steps", "Double steps", "Pairs of digits counting up, like 112,233.44", "112,233.44",
                f -> {
                    if (f.len() < 6 || f.len() % 2 != 0) return false;
                    for (int i = 0; i < f.len(); i += 2) {
                        if (f.digit(i) != f.digit(i + 1)) return false;
                        if (i > 0 && f.digit(i) != f.digit(i - 2) + 1) return false;
                    }
                    return true;
                });

        add(DIGIT_PATTERNS, "palindrome", "Palindrome", "Reads the same forwards and backwards", "1,233.21",
                RollFacts::isPalindrome);
        add(DIGIT_PATTERNS, "ping-pong", "Ping-pong", "Two digits taking turns all the way, like 12,121.21", "12,121.21",
                f -> {
                    if (f.len() < 4 || f.digit(0) == f.digit(1)) return false;
                    for (int i = 2; i < f.len(); i++) if (f.digit(i) != f.digit(i - 2)) return false;
                    return true;
                });
        add(DIGIT_PATTERNS, "ping-pong-finish", "Ping-pong finish", "Last five digits take turns, like ...3,434.34", "513,434.34",
                f -> {
                    int n = f.len();
                    return n >= 5 && f.digit(n - 1) == f.digit(n - 3) && f.digit(n - 2) == f.digit(n - 4)
                            && f.digit(n - 3) == f.digit(n - 5) && f.digit(n - 1) != f.digit(n - 2);
                });
        add(DIGIT_PATTERNS, "triple-finish", "Triple finish", "Last three digits the same", "4,511.11",
                f -> {
                    int n = f.len();
                    return f.digit(n - 1) == f.digit(n - 2) && f.digit(n - 2) == f.digit(n - 3);
                });
        add(DIGIT_PATTERNS, "copycat", "Copycat", "The first half of the digits repeats as the second half", "123,412.34",
                f -> {
                    int n = f.len();
                    if (n < 4 || n % 2 != 0) return false;
                    for (int i = 0; i < n / 2; i++) if (f.digit(i) != f.digit(i + n / 2)) return false;
                    return true;
                });
        add(DIGIT_PATTERNS, "mirror-ends", "Mirror ends", "Ends with the first three digits reversed", "123,453.21",
                f -> f.len() >= 6 && f.digit(0) == f.last() && f.digit(1) == f.digit(f.len() - 2)
                        && f.digit(2) == f.digit(f.len() - 3));
        add(DIGIT_PATTERNS, "bookends", "Bookends", "Starts and ends with the same digit", "4,512.34",
                f -> f.first() == f.last());
        add(DIGIT_PATTERNS, "sandwich", "Sandwich", "A digit with the same digit on both sides, like 393", "8,393.12",
                f -> {
                    for (int i = 0; i + 2 < f.len(); i++) if (f.digit(i) == f.digit(i + 2)) return true;
                    return false;
                });
        add(DIGIT_PATTERNS, "checkerboard", "Checkerboard", "Digits alternate odd and even", "3,416.52",
                f -> {
                    for (int i = 1; i < f.len(); i++) if (f.digit(i) % 2 == f.digit(i - 1) % 2) return false;
                    return true;
                });
        add(DIGIT_PATTERNS, "mountain", "Mountain", "Digits climb to a peak, then fall", "13,875.20",
                f -> peakOrValley(f, true));
        add(DIGIT_PATTERNS, "valley", "Valley", "Digits fall to a low point, then climb", "97,302.58",
                f -> peakOrValley(f, false));
        add(DIGIT_PATTERNS, "zigzag", "Zigzag", "Digits go up, down, up, down, all the way", "1,526.38",
                f -> {
                    if (f.len() < 4) return false;
                    int prev = Integer.signum(f.digit(1) - f.digit(0));
                    if (prev == 0) return false;
                    for (int i = 2; i < f.len(); i++) {
                        int s = Integer.signum(f.digit(i) - f.digit(i - 1));
                        if (s == 0 || s == prev) return false;
                        prev = s;
                    }
                    return true;
                });
        add(DIGIT_PATTERNS, "tidy", "Tidy", "Digits never go down, like 112,358.99", "112,358.99",
                f -> {
                    for (int i = 1; i < f.len(); i++) if (f.digit(i) < f.digit(i - 1)) return false;
                    return true;
                });
        add(DIGIT_PATTERNS, "downhill", "Downhill", "Digits never go up, like 988,531.10", "988,531.10",
                f -> {
                    for (int i = 1; i < f.len(); i++) if (f.digit(i) > f.digit(i - 1)) return false;
                    return true;
                });
        add(DIGIT_PATTERNS, "no-repeats", "No repeats", "Eight digits, all different", "-391,526.48",
                f -> f.len() >= 8 && f.distinct() == f.len());
        add(DIGIT_PATTERNS, "kaleidoscope", "Kaleidoscope", "At least seven different digits", "903,182.64",
                f -> f.distinct() >= 7);
    }

    /** Strictly up then strictly down (mountain), or the reverse (valley), at least 2 steps each way. */
    private static boolean peakOrValley(RollFacts f, boolean mountain) {
        int n = f.len();
        int i = 1;
        int sign = mountain ? 1 : -1;
        while (i < n && Integer.signum(f.digit(i) - f.digit(i - 1)) == sign) i++;
        int firstLeg = i - 1;
        if (firstLeg < 2) return false;
        int turn = i;
        while (i < n && Integer.signum(f.digit(i) - f.digit(i - 1)) == -sign) i++;
        return i == n && (i - turn) >= 2;
    }

    private void digitMix() {
        add(DIGIT_MIX, "lucky-seven", "Lucky seven", "Has at least one 7", "40,712.53", f -> f.count(7) >= 1);
        add(DIGIT_MIX, "double-lucky", "Double lucky", "At least two 7s", "47,712.53", f -> f.count(7) >= 2);
        add(DIGIT_MIX, "triple-lucky", "Triple lucky", "At least three 7s", "77,012.73", f -> f.count(7) >= 3);
        add(DIGIT_MIX, "lucky-streak", "Lucky streak", "At least four 7s", "71,707.27", f -> f.count(7) >= 4);
        add(DIGIT_MIX, "jackpot", "Jackpot", "At least five 7s", "777,017.73", f -> f.count(7) >= 5);
        add(DIGIT_MIX, "super-jackpot", "Super jackpot", "At least six 7s", "777,077.71", f -> f.count(7) >= 6);
        add(DIGIT_MIX, "mega-jackpot", "Mega jackpot", "At least seven 7s", "777,777.72", f -> f.count(7) >= 7);
        add(DIGIT_MIX, "zero-inside", "Zero inside", "Has at least one 0", "31,082.45", f -> f.count(0) >= 1);
        add(DIGIT_MIX, "zero-free", "Zero-free", "No 0 anywhere", "31,482.45", f -> f.count(0) == 0);
        add(DIGIT_MIX, "triple-zero", "Triple zero", "At least three 0s", "30,082.05", f -> f.count(0) >= 3);
        add(DIGIT_MIX, "zero-hero", "Zero hero", "At least five 0s", "-200,100.08", f -> f.count(0) >= 5);
        add(DIGIT_MIX, "ghost-town", "Ghost town", "At least six 0s", "300,010.00", f -> f.count(0) >= 6);

        add(DIGIT_MIX, "heavyweight", "Heavyweight", "Digits add up to 45 or more", "698,457.93", f -> f.sum() >= 45);
        add(DIGIT_MIX, "super-heavyweight", "Super heavyweight", "Digits add up to 52 or more", "998,467.95", f -> f.sum() >= 52);
        add(DIGIT_MIX, "titan", "Titan", "Digits add up to 61 or more", "989,689.79", f -> f.sum() >= 61);
        add(DIGIT_MIX, "colossus", "Colossus", "Digits add up to 63 or more", "998,869.97", f -> f.sum() >= 63);
        add(DIGIT_MIX, "behemoth", "Behemoth", "Digits add up to 67 or more", "999,899.98", f -> f.sum() >= 67);
        add(DIGIT_MIX, "maxed-out", "Maxed out", "Digits add up to 71 or more", "999,999.98", f -> f.sum() >= 71);
        add(DIGIT_MIX, "featherweight", "Featherweight", "Digits add up to 12 or less", "-300,240.12", f -> f.sum() <= 12);
        add(DIGIT_MIX, "paperweight", "Paperweight", "Digits add up to 8 or less", "200,100.31", f -> f.sum() <= 8);
        add(DIGIT_MIX, "weightless", "Weightless", "Digits add up to 4 or less", "100,200.01", f -> f.sum() <= 4);
        add(DIGIT_MIX, "lonely-one", "Lonely one", "A single 1 and nothing but 0s", "10,000.00", f -> f.sum() == 1);
        add(DIGIT_MIX, "lucky-sum", "Lucky sum", "Digits add up to exactly 7", "1,201.21", f -> f.sum() == 7);
        add(DIGIT_MIX, "unlucky-sum", "Unlucky thirteen", "Digits add up to exactly 13", "4,102.33", f -> f.sum() == 13);
        add(DIGIT_MIX, "deep-thought", "Deep thought", "Digits add up to exactly 42", "696,348.06", f -> f.sum() == 42);

        add(DIGIT_MIX, "all-even", "All even", "Every digit is even", "2,048.64", f -> f.allDigits(x -> x % 2 == 0));
        add(DIGIT_MIX, "all-odd", "All odd", "Every digit is odd", "3,571.97", f -> f.allDigits(x -> x % 2 == 1));
        add(DIGIT_MIX, "high-notes", "High notes", "Every digit is 6 to 9", "86,697.78", f -> f.allDigits(x -> x >= 6));
        add(DIGIT_MIX, "prime-parts", "Prime parts", "Every digit is 2, 3, 5 or 7", "52,737.25",
                f -> f.allDigits(x -> x == 2 || x == 3 || x == 5 || x == 7));
        add(DIGIT_MIX, "binary", "Binary", "Only 0s and 1s", "101,101.10", f -> f.allDigits(x -> x <= 1));
        add(DIGIT_MIX, "trinary", "Trinary", "Only 0s, 1s and 2s", "120,211.02", f -> f.allDigits(x -> x <= 2));
        add(DIGIT_MIX, "two-tone", "Two-tone", "Uses exactly two different digits", "1,211.21", f -> f.distinct() == 2);

        add(DIGIT_MIX, "easy-as-123", "Easy as 1-2-3", "Has 123 in it", "41,239.05", f -> f.contains("123"));
        add(DIGIT_MIX, "answer-inside", "The answer inside", "Has 42 in it", "8,342.10", f -> f.contains("42"));
        add(DIGIT_MIX, "secret-agent", "Secret agent", "Has 007 in it", "51,007.38", f -> f.contains("007"));
        add(DIGIT_MIX, "bigger-slice", "Bigger slice of pi", "Has 31415 in it", "131,415.09", f -> f.contains("31415"));
        add(DIGIT_MIX, "slice-of-e", "Slice of e", "Has 2718 in it", "-27,183.65", f -> f.contains("2718"));
        add(DIGIT_MIX, "leet-inside", "Leet inside", "Has 1337 in it", "41,337.92", f -> f.contains("1337"));

        add(DIGIT_MIX, "sum-equals-product", "Sum equals product",
                "The digits add up to the same as they multiply to, like 1.23 (1 + 2 + 3 = 1 × 2 × 3)", "1.23",
                f -> f.sum() > 0 && f.sum() == digitProduct(f));
    }

    private void divisibility() {
        add(DIVISIBILITY, "even-steven", "Even Steven", "Ends in an even digit", "1,204.38", f -> f.last() % 2 == 0);
        add(DIVISIBILITY, "odd-one", "Odd one out", "Ends in an odd digit", "1,204.37", f -> f.last() % 2 == 1);
        add(DIVISIBILITY, "prime-finish", "Prime finish", "Ends in 2, 3, 5 or 7", "4,512.37",
                f -> f.last() == 2 || f.last() == 3 || f.last() == 5 || f.last() == 7);
        Object[][] divisors = {
                {3, "Trio", "-4,512.36"}, {4, "Four square", "4,512.36"}, {6, "Half dozen", "4,512.36"},
                {7, "Seven days", "7,012.18"}, {9, "Nine lives", "4,512.33"},
                {11, "Legs eleven", "1,234.31"}, {12, "Dozen", "-4,512.36"}, {13, "Baker's dozen", "1,000.09"},
                {32, "Thirty-two", "3,200.64"}, {365, "Year-round", "3,650.00"},
                {1024, "Kilobyte", "10,240.00"},
        };
        for (Object[] row : divisors) {
            int n = (int) row[0];
            add(DIVISIBILITY, "divisible-by-" + n, (String) row[1],
                    "The digits, read as one number, divide evenly by " + n, (String) row[2],
                    f -> f.abs() % n == 0);
        }
        add(DIVISIBILITY, "prime-suspect", "Prime suspect", "The digits, read as one number, make a prime", "1,234.57",
                f -> NumberSets.isPrime(f.abs()));
        add(DIVISIBILITY, "hidden-square", "Hidden square", "The digits, read as one number, make a perfect square", "15.21",
                f -> NumberSets.isPerfectPower(f.abs(), 2));
        add(DIVISIBILITY, "hidden-cube", "Hidden cube", "The digits, read as one number, make a perfect cube", "17.28",
                f -> NumberSets.isPerfectPower(f.abs(), 3));
        add(DIVISIBILITY, "hidden-power-of-two", "Hidden power of two",
                "The digits, read as one number, make a power of 2", "655.36",
                f -> f.abs() > 0 && Long.bitCount(f.abs()) == 1);
    }

    private void roundNumbers() {
        Object[][] rounds = {
                {10, "round-ten", "Round ten", "4,870.00"},
                {50, "round-fifty", "Round fifty", "-12,350.00"},
                {100, "round-hundred", "Round hundred", "70,400.00"},
                {500, "round-five-hundred", "Round five hundred", "-81,500.00"},
                {1_000, "round-thousand", "Round thousand", "416,000.00"},
                {5_000, "round-five-thousand", "Round five thousand", "-35,000.00"},
                {10_000, "round-ten-thousand", "Round ten thousand", "290,000.00"},
                {25_000, "round-twenty-five-thousand", "Round twenty-five thousand", "675,000.00"},
                {50_000, "round-fifty-thousand", "Round fifty thousand", "-450,000.00"},
                {100_000, "round-hundred-thousand", "Round hundred thousand", "300,000.00"},
                {250_000, "quarter-million", "Quarter million", "750,000.00"},
                {500_000, "half-million-mark", "Half-million mark", "-500,000.00"},
        };
        for (Object[] row : rounds) {
            int m = (int) row[0];
            add(ROUND_NUMBERS, (String) row[1], (String) row[2],
                    String.format("A whole number that is a multiple of %,d", m), (String) row[3],
                    f -> f.isWhole() && f.whole() % m == 0);
        }
        add(ROUND_NUMBERS, "whole-repdigit", "Whole repdigit", "A whole number with every digit the same, like 7,777.00",
                "7,777.00", f -> f.isWhole() && f.whole() > 0 && NumberSets.isPalindrome(f.whole())
                        && Long.toString(f.whole()).chars().distinct().count() == 1);
        add(ROUND_NUMBERS, "whole-sevens", "Whole sevens", "7, 77, 777 ... up to 777,777, as a whole number", "77,777.00",
                f -> f.isWhole() && f.whole() > 0 && Long.toString(f.whole()).chars().allMatch(c -> c == '7'));
    }

    private void math() {
        BitSet primes = NumberSets.PRIMES;
        whole(MATH, "prime-time", "Prime time", "A whole number that is prime", "7,919.00", primes);
        whole(MATH, "twin-prime", "Twin prime", "A prime with another prime 2 away", "-1,031.00",
                NumberSets.where(n -> primes.get((int) n) && ((n >= 2 && primes.get((int) n - 2))
                        || (n + 2 <= NumberSets.MAX_WHOLE && primes.get((int) n + 2)))));
        whole(MATH, "palindromic-prime", "Palindromic prime", "A prime that reads the same both ways", "10,301.00",
                NumberSets.where(n -> primes.get((int) n) && NumberSets.isPalindrome(n)));
        whole(MATH, "happy-number", "Happy number", "Squaring and adding its digits over and over reaches 1", "-1,000.00",
                NumberSets.where(NumberSets::isHappy));
        whole(MATH, "perfect-square", "Perfect square", "A whole number times itself", "1,024.00", NumberSets.kthPowers(2));
        whole(MATH, "perfect-cube", "Perfect cube", "A whole number cubed", "3,375.00", NumberSets.kthPowers(3));
        whole(MATH, "fourth-power", "Fourth power", "A whole number to the 4th power", "-20,736.00", NumberSets.kthPowers(4));
        whole(MATH, "fifth-power", "Fifth power", "A whole number to the 5th power", "248,832.00", NumberSets.kthPowers(5));
        whole(MATH, "sixth-power", "Sixth power", "A whole number to the 6th power", "46,656.00", NumberSets.kthPowers(6));
        whole(MATH, "seventh-power", "Seventh power", "A whole number to the 7th power", "78,125.00", NumberSets.kthPowers(7));
        whole(MATH, "eighth-power", "Eighth power", "A whole number to the 8th power", "390,625.00", NumberSets.kthPowers(8));
        whole(MATH, "ninth-power", "Ninth power", "A whole number to the 9th power", "262,144.00", NumberSets.kthPowers(9));
        whole(MATH, "tenth-power", "Tenth power", "A whole number to the 10th power", "59,049.00", NumberSets.kthPowers(10));
        whole(MATH, "triangular", "Triangular", "1 + 2 + 3 + ... up to some number", "5,050.00",
                NumberSets.sequence(n -> n * (n + 1) / 2));
        whole(MATH, "pyramid-stack", "Pyramid stack", "A tetrahedral number: balls stacked in a pyramid", "-1,140.00",
                NumberSets.sequence(n -> n * (n + 1) * (n + 2) / 6));
        whole(MATH, "pentagonal", "Pentagonal", "Dots that form a pentagon", "925.00",
                NumberSets.sequence(n -> n * (3 * n - 1) / 2));
        whole(MATH, "hexagonal", "Hexagonal", "Dots that form a hexagon", "-1,128.00",
                NumberSets.sequence(n -> n * (2 * n - 1)));
        whole(MATH, "square-triangular", "Square triangular", "Both a perfect square and triangular: 0, 1, 36, 1,225, 41,616",
                "1,225.00", NumberSets.of(0, 1, 36, 1_225, 41_616));
        whole(MATH, "fibonacci", "Fibonacci", "In the sequence 0, 1, 1, 2, 3, 5, 8, 13 ...", "6,765.00",
                NumberSets.recurrence(0, 1));
        whole(MATH, "lucas", "Lucas", "In the sequence 2, 1, 3, 4, 7, 11, 18 ...", "-5,778.00",
                NumberSets.recurrence(2, 1));
        whole(MATH, "pell", "Pell", "In the sequence 0, 1, 2, 5, 12, 29, 70 ...", "985.00",
                pell());
        whole(MATH, "catalan", "Catalan", "A Catalan number: 1, 2, 5, 14, 42, 132 ...", "4,862.00",
                NumberSets.of(1, 2, 5, 14, 42, 132, 429, 1_430, 4_862, 16_796, 58_786, 208_012, 742_900));
        whole(MATH, "factorial", "Factorial", "1 × 2 × 3 × ... up to some number, like 5,040", "5,040.00",
                NumberSets.of(1, 2, 6, 24, 120, 720, 5_040, 40_320, 362_880));
        whole(MATH, "power-of-two", "Power of two", "1, 2, 4, 8, 16 ... up to 524,288", "65,536.00", NumberSets.powersOf(2));
        whole(MATH, "power-of-three", "Power of three", "1, 3, 9, 27 ... up to 531,441", "-59,049.00", NumberSets.powersOf(3));
        whole(MATH, "power-of-five", "Power of five", "1, 5, 25, 125 ... up to 390,625", "3,125.00", NumberSets.powersOf(5));
        whole(MATH, "power-of-seven", "Power of seven", "1, 7, 49, 343 ... up to 823,543", "-2,401.00", NumberSets.powersOf(7));
        whole(MATH, "power-of-ten", "Power of ten", "1, 10, 100 ... up to 1,000,000", "100,000.00", NumberSets.powersOf(10));
        whole(MATH, "perfect-number", "Perfect number", "Its smaller divisors add up to exactly itself: 6, 28, 496, 8,128",
                "496.00", NumberSets.of(6, 28, 496, 8_128));
        whole(MATH, "fermat-prime", "Fermat prime", "3, 5, 17, 257 or 65,537", "-65,537.00",
                NumberSets.of(3, 5, 17, 257, 65_537));
        whole(MATH, "mersenne-prime", "Mersenne prime", "A prime one less than a power of 2: 3, 7, 31, 127 ...", "8,191.00",
                NumberSets.of(3, 7, 31, 127, 8_191, 131_071, 524_287));
        whole(MATH, "fibonacci-prime", "Fibonacci prime", "A Fibonacci number that is prime", "28,657.00",
                NumberSets.of(2, 3, 5, 13, 89, 233, 1_597, 28_657, 514_229));
        whole(MATH, "armstrong", "Armstrong number", "Equals its digits raised to the digit count: 153 = 1³ + 5³ + 3³",
                "153.00", NumberSets.where(NumberSets::isArmstrong));
        whole(MATH, "split-square", "Split square",
                "Square it, cut the result in two, and the parts add back up: 45² = 20|25, and 20 + 25 = 45",
                "45.00", NumberSets.where(NumberSets::isSplitSquare));
        whole(MATH, "taxicab", "Taxicab", "A sum of two cubes in two different ways, like 1,729", "4,104.00",
                NumberSets.taxicab());
        whole(MATH, "amicable", "Amicable", "Part of a pair whose divisors add up to each other, like 220 and 284",
                "284.00", NumberSets.amicable());
        whole(MATH, "highly-composite", "Highly composite", "Has more divisors than any smaller number", "5,040.00",
                NumberSets.highlyComposite());
        whole(MATH, "platonic", "Platonic", "Faces on a Platonic solid (dice): 4, 6, 8, 12 or 20", "20.00",
                NumberSets.of(4, 6, 8, 12, 20));
        whole(MATH, "month-length", "Month length", "Days in a month: 28, 29, 30 or 31", "31.00",
                NumberSets.of(28, 29, 30, 31));
        whole(MATH, "perfect-game", "Perfect game", "A perfect score: 147 (snooker), 180 (darts) or 300 (bowling)",
                "300.00", NumberSets.of(147, 180, 300));
    }

    private static BitSet pell() {
        BitSet s = new BitSet(NumberSets.MAX_WHOLE + 1);
        long a = 0, b = 1;
        while (a <= NumberSets.MAX_WHOLE) {
            s.set((int) a);
            long next = 2 * b + a;
            a = b;
            b = next;
        }
        return s;
    }

    private void famousNumbers() {
        add(FAMOUS, "absolute-zero", "Absolute zero", "Exactly 0.00", "0.00", f -> f.abs() == 0);
        famous("the-edge", "The edge", "Exactly 1,000,000.00 or -1,000,000.00", "1,000,000.00");
        famous("one-short", "One short", "999,999.99 or -999,999.99", "999,999.99");
        famous("penny", "Penny", "0.01 or -0.01", "0.01");
        famous("halfway", "Halfway", "Exactly 500,000.00 or -500,000.00", "500,000.00");
        famous("pi", "Pi", "3.14, the circle constant", "3.14");
        famous("pi-in-full", "Pi in full", "314,159.27, pi's first eight digits", "314,159.27");
        famous("tau", "Tau", "6.28, two pi", "6.28");
        famous("e", "Euler's number", "2.72, the base of natural logarithms", "2.72");
        famous("e-in-full", "e in full", "271,828.18, e's first eight digits", "271,828.18");
        famous("golden-ratio", "Golden ratio", "1.62, the golden ratio", "1.62");
        famous("golden-in-full", "Golden ratio in full", "161,803.40, the golden ratio's first digits", "161,803.40");
        famous("root-two", "Root two", "1.41, the square root of 2", "1.41");
        famous("root-two-in-full", "Root two in full", "141,421.36, the square root of 2's first digits", "141,421.36");
        famous("root-three", "Root three", "1.73, the square root of 3", "1.73");
        famous("gravity", "Gravity", "9.81, Earth's gravity in m/s²", "9.81");
        famous("avogadro", "Avogadro", "6.02, from Avogadro's number (6.02 × 10²³)", "6.02");
        famous("speed-of-light", "Speed of light", "299,792.46 km per second", "299,792.46");
        famous("speed-of-sound", "Speed of sound", "343.00, about the speed of sound in m/s", "343.00");
        famous("body-temperature", "Body temperature", "98.60 °F", "98.60");
        famous("boiling-point", "Boiling point", "212.00 °F, where water boils", "212.00");
        famous("freezing-point", "Freezing point", "32.00 °F, where water freezes", "32.00");
        famousSigned("absolute-cold", "Absolute cold", "-273.15 °C, the coldest possible temperature", "-273.15");
        famousSigned("absolute-cold-f", "Absolute cold (°F)", "-459.67 °F, the coldest possible temperature", "-459.67");
        famousSigned("crossover", "Crossover", "-40.00, where Celsius and Fahrenheit meet", "-40.00");
        famous("the-answer", "The answer", "42.00, the answer to life, the universe and everything", "42.00");
        famous("leet", "Leet", "1,337.00", "1,337.00");
        famous("error-404", "Error 404", "404.00, page not found", "404.00");
        famous("year-length", "Year length", "365.25, days in a year on average", "365.25");
        famous("ramanujan", "Ramanujan's number", "1,729.00, the famous taxicab number", "1,729.00");
        famous("kaprekar", "Kaprekar's constant", "6,174.00", "6,174.00");
        famous("minutes-in-a-year", "Minutes in a year", "525,600.00", "525,600.00");
        famous("seconds-in-a-day", "Seconds in a day", "86,400.00", "86,400.00");
        famous("everest", "Everest", "8,848.86, Mount Everest's height in metres", "8,848.86");
        famous("mile-in-feet", "A mile in feet", "5,280.00", "5,280.00");
        famous("moon-distance", "Moon distance", "384,400.00, the average km to the Moon", "384,400.00");
        famous("earth-circumference", "Around the Earth", "40,075.00, the Earth's circumference in km", "40,075.00");
        famous("concert-pitch", "Concert pitch", "440.00, the note A in Hz", "440.00");
        famous("marathon", "Marathon", "42.20, a marathon in km", "42.20");
        famous("gross", "A gross", "144.00, a dozen dozen", "144.00");
        famous("deck-of-cards", "Deck of cards", "52.00", "52.00");

        Set<Long> mirror = Set.copyOf(famousBothSigns);
        addSigned(FAMOUS, "mirror-world", "Mirror world", "Any famous number, but negative", "-3.14",
                f -> f.negative() && mirror.contains(f.abs()));
    }
}
