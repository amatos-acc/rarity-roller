package com.alexander.roller.rarity;

import static com.alexander.roller.rarity.Theme.*;

/** Digit patterns: runs, staircases, palindromes and shapes in the digits. */
final class DigitPatternCategories {

    private DigitPatternCategories() {}

    static void addTo(CategoryList list) {
        list.add(DIGIT_PATTERNS, "doubles", "Doubles", "Two of the same digit side by side", "4,551.20",
                f -> f.longestRun() >= 2);
        list.add(DIGIT_PATTERNS, "hat-trick", "Hat trick", "Three of the same digit in a row", "4,555.12",
                f -> f.longestRun() >= 3);
        list.add(DIGIT_PATTERNS, "four-of-a-kind", "Four of a kind", "Four of the same digit in a row", "38,888.10",
                f -> f.longestRun() >= 4);
        list.add(DIGIT_PATTERNS, "high-five", "High five", "Five of the same digit in a row", "222,221.04",
                f -> f.longestRun() >= 5);
        list.add(DIGIT_PATTERNS, "six-pack", "Six pack", "Six of the same digit in a row", "-466,666.60",
                f -> f.longestRun() >= 6);
        list.add(DIGIT_PATTERNS, "seven-up", "Seven up", "Seven of the same digit in a row", "333,333.38",
                f -> f.longestRun() >= 7);
        list.add(DIGIT_PATTERNS, "repdigit", "Repdigit", "Every digit the same", "777.77",
                f -> f.distinct() == 1);
        String[] words = {"", "1s", "2s", "3s", "4s", "5s", "6s", "7s", "8s", "9s"};
        for (int k = 1; k <= 9; k++) {
            final int digit = k;
            String one = String.valueOf(k);
            list.add(DIGIT_PATTERNS, "all-" + k + "s", "All " + words[k],
                    "Every digit is a " + k + ", like " + one.repeat(3) + "." + one.repeat(2),
                    one.repeat(4) + "." + one.repeat(2),
                    f -> f.distinct() == 1 && f.first() == digit);
        }

        list.add(DIGIT_PATTERNS, "up-three", "Up three", "Three digits counting up in a row, like 345", "10,345.92",
                f -> f.longestUp() >= 3);
        list.add(DIGIT_PATTERNS, "climbing", "Climbing", "Four digits counting up in a row", "21,234.09",
                f -> f.longestUp() >= 4);
        list.add(DIGIT_PATTERNS, "staircase", "Staircase", "Five digits counting up in a row", "345,670.12",
                f -> f.longestUp() >= 5);
        list.add(DIGIT_PATTERNS, "escalator", "Escalator", "Six digits counting up in a row", "123,456.08",
                f -> f.longestUp() >= 6);
        list.add(DIGIT_PATTERNS, "skyscraper", "Skyscraper", "Seven digits counting up in a row", "123,456.70",
                f -> f.longestUp() >= 7);
        list.add(DIGIT_PATTERNS, "moonshot", "Moonshot", "Eight digits counting up: 123,456.78 or 234,567.89", "234,567.89",
                f -> f.longestUp() >= 8);
        list.add(DIGIT_PATTERNS, "down-three", "Down three", "Three digits counting down in a row, like 543", "10,543.92",
                f -> f.longestDown() >= 3);
        list.add(DIGIT_PATTERNS, "descending", "Descending", "Four digits counting down in a row", "-37,654.01",
                f -> f.longestDown() >= 4);
        list.add(DIGIT_PATTERNS, "countdown", "Countdown", "Five digits counting down in a row", "765,431.08",
                f -> f.longestDown() >= 5);
        list.add(DIGIT_PATTERNS, "freefall", "Freefall", "Six digits counting down in a row", "876,543.09",
                f -> f.longestDown() >= 6);
        list.add(DIGIT_PATTERNS, "avalanche", "Avalanche", "Seven digits counting down in a row", "876,543.20",
                f -> f.longestDown() >= 7);
        list.add(DIGIT_PATTERNS, "liftoff", "Liftoff", "Eight digits counting down, like 987,654.32", "765,432.10",
                f -> f.longestDown() >= 8);
        list.add(DIGIT_PATTERNS, "perfect-climb", "Perfect climb", "Every digit counts up, start to finish", "3,456.78",
                f -> f.longestUp() == f.len());
        list.add(DIGIT_PATTERNS, "perfect-countdown", "Perfect countdown", "Every digit counts down, start to finish", "-6,543.21",
                f -> f.longestDown() == f.len());
        for (int s = 1; s <= 4; s++) {
            final int start = s;
            StringBuilder ex = new StringBuilder();
            for (int i = 0; i < 6; i++) ex.append(start + i);
            String e = ex.toString();
            list.add(DIGIT_PATTERNS, "climb-from-" + s, "Climb from " + s,
                    "Every digit counts up, starting at " + s,
                    e.substring(0, 4) + "." + e.substring(4),
                    f -> f.first() == start && f.longestUp() == f.len());
        }
        for (int s = 9; s >= 5; s--) {
            final int start = s;
            StringBuilder ex = new StringBuilder();
            for (int i = 0; i < 5; i++) ex.append(start - i);
            String e = ex.toString();
            list.add(DIGIT_PATTERNS, "countdown-from-" + s, "Countdown from " + s,
                    "Every digit counts down, starting at " + s,
                    e.substring(0, 3) + "." + e.substring(3),
                    f -> f.first() == start && f.longestDown() == f.len());
        }
        list.add(DIGIT_PATTERNS, "double-steps", "Double steps", "Pairs of digits counting up, like 112,233.44", "112,233.44",
                f -> {
                    if (f.len() < 6 || f.len() % 2 != 0) return false;
                    for (int i = 0; i < f.len(); i += 2) {
                        if (f.digit(i) != f.digit(i + 1)) return false;
                        if (i > 0 && f.digit(i) != f.digit(i - 2) + 1) return false;
                    }
                    return true;
                });

        list.add(DIGIT_PATTERNS, "palindrome", "Palindrome", "Reads the same forwards and backwards", "1,233.21",
                RollFacts::isPalindrome);
        list.add(DIGIT_PATTERNS, "ping-pong", "Ping-pong", "Two digits taking turns all the way, like 12,121.21", "12,121.21",
                f -> {
                    if (f.len() < 4 || f.digit(0) == f.digit(1)) return false;
                    for (int i = 2; i < f.len(); i++) if (f.digit(i) != f.digit(i - 2)) return false;
                    return true;
                });
        list.add(DIGIT_PATTERNS, "ping-pong-finish", "Ping-pong finish", "Last five digits take turns, like ...3,434.34", "513,434.34",
                f -> {
                    int n = f.len();
                    return n >= 5 && f.digit(n - 1) == f.digit(n - 3) && f.digit(n - 2) == f.digit(n - 4)
                            && f.digit(n - 3) == f.digit(n - 5) && f.digit(n - 1) != f.digit(n - 2);
                });
        list.add(DIGIT_PATTERNS, "triple-finish", "Triple finish", "Last three digits the same", "4,511.11",
                f -> {
                    int n = f.len();
                    return f.digit(n - 1) == f.digit(n - 2) && f.digit(n - 2) == f.digit(n - 3);
                });
        list.add(DIGIT_PATTERNS, "copycat", "Copycat", "The first half of the digits repeats as the second half", "123,412.34",
                f -> {
                    int n = f.len();
                    if (n < 4 || n % 2 != 0) return false;
                    for (int i = 0; i < n / 2; i++) if (f.digit(i) != f.digit(i + n / 2)) return false;
                    return true;
                });
        list.add(DIGIT_PATTERNS, "mirror-ends", "Mirror ends", "Ends with the first three digits reversed", "123,453.21",
                f -> f.len() >= 6 && f.digit(0) == f.last() && f.digit(1) == f.digit(f.len() - 2)
                        && f.digit(2) == f.digit(f.len() - 3));
        list.add(DIGIT_PATTERNS, "bookends", "Bookends", "Starts and ends with the same digit", "4,512.34",
                f -> f.first() == f.last());
        list.add(DIGIT_PATTERNS, "sandwich", "Sandwich", "A digit with the same digit on both sides, like 393", "8,393.12",
                f -> {
                    for (int i = 0; i + 2 < f.len(); i++) if (f.digit(i) == f.digit(i + 2)) return true;
                    return false;
                });
        list.add(DIGIT_PATTERNS, "checkerboard", "Checkerboard", "Digits alternate odd and even", "3,416.52",
                f -> {
                    for (int i = 1; i < f.len(); i++) if (f.digit(i) % 2 == f.digit(i - 1) % 2) return false;
                    return true;
                });
        list.add(DIGIT_PATTERNS, "mountain", "Mountain", "Digits climb to a peak, then fall", "13,875.20",
                f -> peakOrValley(f, true));
        list.add(DIGIT_PATTERNS, "valley", "Valley", "Digits fall to a low point, then climb", "97,302.58",
                f -> peakOrValley(f, false));
        list.add(DIGIT_PATTERNS, "zigzag", "Zigzag", "Digits go up, down, up, down, all the way", "1,526.38",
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
        list.add(DIGIT_PATTERNS, "tidy", "Tidy", "Digits never go down, like 112,358.99", "112,358.99",
                f -> {
                    for (int i = 1; i < f.len(); i++) if (f.digit(i) < f.digit(i - 1)) return false;
                    return true;
                });
        list.add(DIGIT_PATTERNS, "downhill", "Downhill", "Digits never go up, like 988,531.10", "988,531.10",
                f -> {
                    for (int i = 1; i < f.len(); i++) if (f.digit(i) > f.digit(i - 1)) return false;
                    return true;
                });
        list.add(DIGIT_PATTERNS, "no-repeats", "No repeats", "Eight digits, all different", "-391,526.48",
                f -> f.len() >= 8 && f.distinct() == f.len());
        list.add(DIGIT_PATTERNS, "kaleidoscope", "Kaleidoscope", "At least seven different digits", "903,182.64",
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
}
