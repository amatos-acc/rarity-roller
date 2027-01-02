package com.alexander.roller.rarity;

import static com.alexander.roller.rarity.Theme.*;

import java.util.Set;

/** Digit patterns: runs, staircases, palindromes and shapes in the digits. */
final class DigitPatternCategories {

    private DigitPatternCategories() {}

    static void addTo(CategoryList list) {
        list.add(DIGIT_PATTERNS, "doubles", "Doubles", "Two of the same digit side by side", "4,551.20",
                f -> f.longestRun() >= 2).explain(Why.sameRun());
        list.add(DIGIT_PATTERNS, "hat-trick", "Hat trick", "Three of the same digit in a row", "4,555.12",
                f -> f.longestRun() >= 3).explain(Why.sameRun());
        list.add(DIGIT_PATTERNS, "four-of-a-kind", "Four of a kind", "Four of the same digit in a row", "38,888.10",
                f -> f.longestRun() >= 4).explain(Why.sameRun());
        list.add(DIGIT_PATTERNS, "high-five", "High five", "Five of the same digit in a row", "222,221.04",
                f -> f.longestRun() >= 5).explain(Why.sameRun());
        list.add(DIGIT_PATTERNS, "six-pack", "Six pack", "Six of the same digit in a row", "-466,666.60",
                f -> f.longestRun() >= 6).explain(Why.sameRun());
        list.add(DIGIT_PATTERNS, "seven-up", "Seven up", "Seven of the same digit in a row", "333,333.38",
                f -> f.longestRun() >= 7).explain(Why.sameRun());
        list.add(DIGIT_PATTERNS, "repdigit", "Repdigit", "Every digit the same", "777.77",
                f -> f.distinct() == 1).explain(Why.tally());
        String[] words = {"", "1s", "2s", "3s", "4s", "5s", "6s", "7s", "8s", "9s"};
        for (int k = 1; k <= 9; k++) {
            final int digit = k;
            String one = String.valueOf(k);
            list.add(DIGIT_PATTERNS, "all-" + k + "s", "All " + words[k],
                    "Every digit is a " + k + ", like " + one.repeat(3) + "." + one.repeat(2),
                    one.repeat(4) + "." + one.repeat(2),
                    f -> f.distinct() == 1 && f.first() == digit).explain(Why.tally());
        }

        list.add(DIGIT_PATTERNS, "up-three", "Up three", "Three digits counting up in a row, like 345", "10,345.92",
                f -> f.longestUp() >= 3).explain(Why.stepRun(1));
        list.add(DIGIT_PATTERNS, "climbing", "Climbing", "Four digits counting up in a row", "21,234.09",
                f -> f.longestUp() >= 4).explain(Why.stepRun(1));
        list.add(DIGIT_PATTERNS, "staircase", "Staircase", "Five digits counting up in a row", "345,670.12",
                f -> f.longestUp() >= 5).explain(Why.stepRun(1));
        list.add(DIGIT_PATTERNS, "escalator", "Escalator", "Six digits counting up in a row", "123,456.08",
                f -> f.longestUp() >= 6).explain(Why.stepRun(1));
        list.add(DIGIT_PATTERNS, "skyscraper", "Skyscraper", "Seven digits counting up in a row", "123,456.70",
                f -> f.longestUp() >= 7).explain(Why.stepRun(1));
        list.add(DIGIT_PATTERNS, "moonshot", "Moonshot", "Eight digits counting up: 123,456.78 or 234,567.89", "234,567.89",
                f -> f.longestUp() >= 8).explain(Why.stepRun(1));
        list.add(DIGIT_PATTERNS, "down-three", "Down three", "Three digits counting down in a row, like 543", "10,543.92",
                f -> f.longestDown() >= 3).explain(Why.stepRun(-1));
        list.add(DIGIT_PATTERNS, "descending", "Descending", "Four digits counting down in a row", "-37,654.01",
                f -> f.longestDown() >= 4).explain(Why.stepRun(-1));
        list.add(DIGIT_PATTERNS, "countdown", "Countdown", "Five digits counting down in a row", "765,431.08",
                f -> f.longestDown() >= 5).explain(Why.stepRun(-1));
        list.add(DIGIT_PATTERNS, "freefall", "Freefall", "Six digits counting down in a row", "876,543.09",
                f -> f.longestDown() >= 6).explain(Why.stepRun(-1));
        list.add(DIGIT_PATTERNS, "avalanche", "Avalanche", "Seven digits counting down in a row", "876,543.20",
                f -> f.longestDown() >= 7).explain(Why.stepRun(-1));
        list.add(DIGIT_PATTERNS, "liftoff", "Liftoff", "Eight digits counting down, like 987,654.32", "765,432.10",
                f -> f.longestDown() >= 8).explain(Why.stepRun(-1));
        list.add(DIGIT_PATTERNS, "perfect-climb", "Perfect climb", "Every digit counts up, start to finish", "3,456.78",
                f -> f.longestUp() == f.len()).explain(Why.steps());
        list.add(DIGIT_PATTERNS, "perfect-countdown", "Perfect countdown", "Every digit counts down, start to finish", "-6,543.21",
                f -> f.longestDown() == f.len()).explain(Why.steps());
        for (int s = 1; s <= 4; s++) {
            final int start = s;
            StringBuilder ex = new StringBuilder();
            for (int i = 0; i < 6; i++) ex.append(start + i);
            String e = ex.toString();
            list.add(DIGIT_PATTERNS, "climb-from-" + s, "Climb from " + s,
                    "Every digit counts up, starting at " + s,
                    e.substring(0, 4) + "." + e.substring(4),
                    f -> f.first() == start && f.longestUp() == f.len()).explain(Why.steps());
        }
        for (int s = 9; s >= 5; s--) {
            final int start = s;
            StringBuilder ex = new StringBuilder();
            for (int i = 0; i < 5; i++) ex.append(start - i);
            String e = ex.toString();
            list.add(DIGIT_PATTERNS, "countdown-from-" + s, "Countdown from " + s,
                    "Every digit counts down, starting at " + s,
                    e.substring(0, 3) + "." + e.substring(3),
                    f -> f.first() == start && f.longestDown() == f.len()).explain(Why.steps());
        }
        list.add(DIGIT_PATTERNS, "double-steps", "Double steps", "Pairs of digits counting up, like 112,233.44 (a millions digit is left out)", "112,233.44",
                f -> {
                    int from = Why.eightFrom(f);
                    if (f.len() - from < 6 || (f.len() - from) % 2 != 0) return false;
                    for (int i = from; i < f.len(); i += 2) {
                        if (f.digit(i) != f.digit(i + 1)) return false;
                        if (i > from && f.digit(i) != f.digit(i - 2) + 1) return false;
                    }
                    return true;
                }).explain(Why.lastEightPairs());

        list.add(DIGIT_PATTERNS, "palindrome", "Palindrome", "Reads the same forwards and backwards", "1,233.21",
                RollFacts::isPalindrome).explain(Why.mirror());
        list.add(DIGIT_PATTERNS, "ping-pong", "Ping-pong", "Two digits taking turns all the way, like 12,121.21", "12,121.21",
                f -> {
                    if (f.len() < 4 || f.digit(0) == f.digit(1)) return false;
                    for (int i = 2; i < f.len(); i++) if (f.digit(i) != f.digit(i - 2)) return false;
                    return true;
                }).explain(Why.period(2));
        list.add(DIGIT_PATTERNS, "ping-pong-finish", "Ping-pong finish", "Last five digits take turns, like ...3,434.34", "513,434.34",
                f -> {
                    int n = f.len();
                    return n >= 5 && f.digit(n - 1) == f.digit(n - 3) && f.digit(n - 2) == f.digit(n - 4)
                            && f.digit(n - 3) == f.digit(n - 5) && f.digit(n - 1) != f.digit(n - 2);
                }).explain(Why.finish(5));
        list.add(DIGIT_PATTERNS, "triple-finish", "Triple finish", "Last three digits the same", "4,511.11",
                f -> {
                    int n = f.len();
                    return f.digit(n - 1) == f.digit(n - 2) && f.digit(n - 2) == f.digit(n - 3);
                }).explain(Why.finish(3));
        list.add(DIGIT_PATTERNS, "copycat", "Copycat", "The first half of the digits repeats as the second half", "123,412.34",
                f -> {
                    int n = f.len();
                    if (n < 4 || n % 2 != 0) return false;
                    for (int i = 0; i < n / 2; i++) if (f.digit(i) != f.digit(i + n / 2)) return false;
                    return true;
                }).explain(Why.halves());
        list.add(DIGIT_PATTERNS, "mirror-ends", "Mirror ends", "Ends with the first three digits reversed", "123,453.21",
                f -> f.len() >= 6 && f.digit(0) == f.last() && f.digit(1) == f.digit(f.len() - 2)
                        && f.digit(2) == f.digit(f.len() - 3)).explain(Why.ends(3));
        list.add(DIGIT_PATTERNS, "bookends", "Bookends", "Starts and ends with the same digit", "4,512.34",
                f -> f.first() == f.last()).explain(Why.ends(1));
        list.add(DIGIT_PATTERNS, "sandwich", "Sandwich", "A digit with the same digit on both sides, like 393", "8,393.12",
                f -> {
                    for (int i = 0; i + 2 < f.len(); i++) if (f.digit(i) == f.digit(i + 2)) return true;
                    return false;
                }).explain(Why.sandwich());
        list.add(DIGIT_PATTERNS, "checkerboard", "Checkerboard", "Digits alternate odd and even", "3,416.52",
                f -> {
                    for (int i = 1; i < f.len(); i++) if (f.digit(i) % 2 == f.digit(i - 1) % 2) return false;
                    return true;
                }).explain(Why.parity());
        list.add(DIGIT_PATTERNS, "mountain", "Mountain", "Digits climb to a peak, then fall", "13,875.20",
                f -> peakOrValley(f, true)).explain(Why.steps());
        list.add(DIGIT_PATTERNS, "valley", "Valley", "Digits fall to a low point, then climb", "97,302.58",
                f -> peakOrValley(f, false)).explain(Why.steps());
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
                }).explain(Why.steps());
        list.add(DIGIT_PATTERNS, "tidy", "Tidy", "Digits never go down, like 112,358.99", "112,358.99",
                f -> {
                    for (int i = 1; i < f.len(); i++) if (f.digit(i) < f.digit(i - 1)) return false;
                    return true;
                }).explain(Why.steps());
        list.add(DIGIT_PATTERNS, "downhill", "Downhill", "Digits never go up, like 988,531.10", "988,531.10",
                f -> {
                    for (int i = 1; i < f.len(); i++) if (f.digit(i) > f.digit(i - 1)) return false;
                    return true;
                }).explain(Why.steps());
        list.add(DIGIT_PATTERNS, "no-repeats", "No repeats", "Eight or more digits, all different", "-391,526.48",
                f -> f.len() >= 8 && f.distinct() == f.len()).explain(Why.sorted());
        list.add(DIGIT_PATTERNS, "kaleidoscope", "Kaleidoscope", "At least seven different digits", "903,182.64",
                f -> f.distinct() >= 7).explain(Why.sorted());

        addPairsAndRuns(list);
        addStartsAndEnds(list);
        addSteps(list);
        addRepeatsAndShapes(list);

        addMissedPatterns(list);
        addTierFillers(list);
        addSimilarIdeas(list);
        addEvenStepFillers(list);
        addEvenStepFillersTwo(list);
        addEvenStepFillersThree(list);
        addEvenStepFillersFour(list);
        addEyeCatchers(list);
        addExtremes(list);
        addMoreExtremes(list);
    }

    // ---------------------------------------------------------------- missed ideas (added 2026-12-18)

    private static void addMissedPatterns(CategoryList list) {
        list.add(DIGIT_PATTERNS, "scrambled-staircase", "Scrambled staircase",
                "Eight or nine digits that are a run like 0 to 7 or 1 to 9, in any order", "487,235.96", f -> {
                    if (f.len() < 8) return false;
                    int seen = 0; // one bit per digit
                    for (char ch : f.digits().toCharArray()) seen |= 1 << (ch - '0');
                    if (Integer.bitCount(seen) != f.len()) return false;
                    return (seen >> Integer.numberOfTrailingZeros(seen)) == (1 << f.len()) - 1; // that many bits in a row
                }).explain(Why.sorted());
        list.add(DIGIT_PATTERNS, "upside-down", "Upside down",
                "Reads the same turned upside down: only 0, 1, 8, and 6 and 9 swapping", "89,111.68", f -> {
                    String digits = f.digits();
                    if (digits.length() < 2) return false;
                    String turned = "01----9-86"; // what each digit becomes when turned; - means it can't be turned
                    for (int i = 0, j = digits.length() - 1; i <= j; i++, j--) {
                        if (turned.charAt(digits.charAt(i) - '0') != digits.charAt(j)) return false;
                    }
                    return true;
                }).explain(Why.upsideDown());
        list.add(DIGIT_PATTERNS, "ten-pairs", "Ten pairs", "The last eight digits read in pairs each add to 10, like 82|37|64|19",
                "823,764.19", f -> {
                    if (f.len() < 8) return false;
                    for (int i = Why.eightFrom(f); i < f.len(); i += 2) if (f.digit(i) + f.digit(i + 1) != 10) return false;
                    return true;
                }).explain(Why.lastEightPairSums());
    }

    // ---------------------------------------------------------------- batch 1 (added 2026-12-18)

    private static void addPairsAndRuns(CategoryList list) {
        list.add(DIGIT_PATTERNS, "two-pair", "Two pair", "Two separate doubles, like 44 and 77", "811,911.97",
                f -> runsOfAtLeast(f, 2) >= 2).explain(Why.runs());
        list.add(DIGIT_PATTERNS, "three-pair", "Three pair", "Three separate doubles", "553,302.77",
                f -> runsOfAtLeast(f, 2) >= 3).explain(Why.runs());
        list.add(DIGIT_PATTERNS, "full-house", "Full house", "A triple and a separate double, like 333 and 44",
                "333,184.48", DigitPatternCategories::isFullHouse).explain(Why.runs());
        list.add(DIGIT_PATTERNS, "two-triples", "Two triples", "Two separate runs of three, like 555 and 777",
                "155,577.75", f -> runsOfAtLeast(f, 3) >= 2).explain(Why.runs());
        list.add(DIGIT_PATTERNS, "double-double", "Double double", "Two different doubles side by side, like 3366",
                "951,233.99", f -> {
                    for (int i = 0; i + 3 < f.len(); i++) {
                        if (f.digit(i) == f.digit(i + 1) && f.digit(i + 2) == f.digit(i + 3)
                                && f.digit(i) != f.digit(i + 2)) return true;
                    }
                    return false;
                }).explain(Why.runs());
        list.add(DIGIT_PATTERNS, "triple-double", "Triple double", "Three different doubles in a row, like 224455",
                "422,244.55", f -> {
                    for (int i = 0; i + 5 < f.len(); i++) {
                        if (f.digit(i) == f.digit(i + 1) && f.digit(i + 2) == f.digit(i + 3)
                                && f.digit(i + 4) == f.digit(i + 5)
                                && f.digit(i) != f.digit(i + 2) && f.digit(i + 2) != f.digit(i + 4)) return true;
                    }
                    return false;
                }).explain(Why.runs());
        list.add(DIGIT_PATTERNS, "stutter", "Stutter", "The last eight digits are all in pairs: aa bb cc dd", "220,033.55",
                f -> {
                    if (f.len() < 8) return false;
                    for (int i = Why.eightFrom(f); i < f.len(); i += 2) if (f.digit(i) != f.digit(i + 1)) return false;
                    return true;
                }).explain(Why.lastEightPairs());
    }

    private static void addStartsAndEnds(CategoryList list) {
        list.add(DIGIT_PATTERNS, "triple-start", "Triple start", "The first three digits are the same", "333,149.56",
                f -> f.len() >= 4 && allSame(f, 0, 3)).explain(Why.start(3));
        list.add(DIGIT_PATTERNS, "quad-start", "Quad start", "The first four digits are the same", "444,486.37",
                f -> f.len() >= 5 && allSame(f, 0, 4)).explain(Why.start(4));
        list.add(DIGIT_PATTERNS, "quad-finish", "Quad finish", "The last four digits are the same", "394,677.77",
                f -> f.len() >= 5 && allSame(f, f.len() - 4, f.len())).explain(Why.finish(4));
        list.add(DIGIT_PATTERNS, "middle-run", "Middle run", "Eight or more digits, and all but the first two and last two are the same",
                "565,555.14", f -> f.len() >= 8 && allSame(f, 2, f.len() - 2)).explain(Why.runs());
        list.add(DIGIT_PATTERNS, "twin-ends", "Twin ends", "Starts with a double and ends with a double", "44,012.77",
                f -> f.len() >= 5 && f.digit(0) == f.digit(1) && f.last() == f.digit(f.len() - 2)).explain(Why.ends(2));
        list.add(DIGIT_PATTERNS, "return-trip", "Return trip", "Ends with the first two digits again, like 97...97",
                "970,835.97", f -> f.len() >= 5 && f.digit(0) == f.digit(f.len() - 2) && f.digit(1) == f.last()).explain(Why.ends(2));
        list.add(DIGIT_PATTERNS, "strong-start", "Strong start", "The first three digits count up by 1, like 567...",
                "56,792.82", f -> stepsBy(f, 0, 3, 1)).explain(Why.start(3));
        list.add(DIGIT_PATTERNS, "strong-finish", "Strong finish", "The last three digits count up by 1, like ...4.56",
                "493,262.34", f -> stepsBy(f, f.len() - 3, 3, 1)).explain(Why.finish(3));
        list.add(DIGIT_PATTERNS, "soft-landing", "Soft landing", "The last three digits count down by 1, like ...6.54",
                "376,317.65", f -> stepsBy(f, f.len() - 3, 3, -1)).explain(Why.finish(3));
        list.add(DIGIT_PATTERNS, "head-start", "Head start", "The first digit is bigger than every other digit",
                "921,401.21", f -> {
                    for (int i = 1; i < f.len(); i++) if (f.digit(i) >= f.first()) return false;
                    return true;
                }).explain(Why.biggestEnd(true));
        // The leading digit, 1 to 5 on this range (the millions digit of a seven-digit roll).
        list.add(DIGIT_PATTERNS, "underdog-lead", "Underdog lead", "The first digit is smaller than every other digit",
                "1,482,936.57", f -> {
                    if (f.whole() < 1 || f.len() < 3) return false;
                    for (int i = 1; i < f.len(); i++) if (f.digit(i) <= f.first()) return false;
                    return true;
                }).explain(Why.smallestFirst());
        list.add(DIGIT_PATTERNS, "says-it-means-it", "Says it, means it",
                "The first digit is 3, 4 or 5 and appears exactly that many times, like the three 3s in -345,439.73",
                "-345,439.73", f -> f.first() >= 3 && f.first() <= 5 && f.count(f.first()) == f.first())
                .explain(Why.leaderCount());
        list.add(DIGIT_PATTERNS, "head-count", "Head count",
                "A first digit of 2 to 5, then exactly that many of one other digit in a row, like 200,944.33 (a 2, then 00)",
                "-200,944.33", f -> {
                    int n = f.first();
                    if (n < 2 || n > 5 || f.len() < n + 1) return false;
                    int d = f.digit(1);
                    if (d == n) return false;
                    for (int i = 2; i <= n; i++) if (f.digit(i) != d) return false;
                    return f.len() == n + 1 || f.digit(n + 1) != d;   // exactly n of them
                }).explain(Why.leaderRun());
        list.add(DIGIT_PATTERNS, "launch-countdown", "Launch countdown",
                "It starts by counting down to 1 from its first digit: 321... or 4,321...", "321,058.77", f -> {
                    int n = f.first();
                    if (n < 3 || n > 5 || f.whole() < 100) return false;   // the countdown must be in the whole part
                    for (int i = 0; i < n; i++) if (f.digit(i) != n - i) return false;
                    return true;
                }).explain(Why.leaderCountdown());
        // The first two to five digits. Each rule needs those digits in the whole part, so 1.23
        // doesn't count as starting 1, 2, 3.
        Set<Long> squareOpeners = Set.of(16L, 25L, 36L, 49L, 64L, 81L);
        list.add(DIGIT_PATTERNS, "square-opener", "Square opener", "The first two digits are a square: 16, 25, 36, 49, 64 or 81",
                "1,624,282.38", f -> f.whole() >= 10 && squareOpeners.contains(f.leading(2)))
                .explain(Why.start(2).then(Why.say(f -> squareOpeners.contains(f.leading(2))
                        ? f.leading(2) + " = " + (long) Math.sqrt(f.leading(2)) + " × " + (long) Math.sqrt(f.leading(2)) + "."
                        : f.leading(2) + " isn't a square" + Why.squaresAround(f.leading(2)) + ".")));
        list.add(DIGIT_PATTERNS, "adding-start", "Adding start", "The third digit is the first two added, like 1,231,… (1 + 2 = 3)",
                "1,121,662.36", f -> f.whole() >= 100 && f.digit(2) == f.digit(0) + f.digit(1))
                .explain(Why.start(3).then(Why.say(f -> f.digit(0) + " + " + f.digit(1) + " = " + (f.digit(0) + f.digit(1))
                        + ", and the third digit is " + f.digit(2) + ".")));
        list.add(DIGIT_PATTERNS, "steady-start", "Steady start",
                "The first three digits go up or down in equal steps of 2 or more, like 1,357,… or 4,208,…", "1,357,062.48", f -> {
                    if (f.whole() < 100) return false;
                    int step = f.digit(1) - f.digit(0);
                    return Math.abs(step) >= 2 && f.digit(2) - f.digit(1) == step;
                }).explain(Why.start(3).then(Why.say(f -> "Steps of " + (f.digit(1) - f.digit(0)) + " and " + (f.digit(2) - f.digit(1)) + ".")));
        list.add(DIGIT_PATTERNS, "hollow-start", "Hollow start", "The first digit, then two 0s, like 1,003,218.55",
                "1,003,218.55", f -> f.whole() >= 100 && f.digit(1) == 0 && f.digit(2) == 0).explain(Why.start(3));
        list.add(DIGIT_PATTERNS, "doubling-opener", "Doubling opener", "Starts 124 or 248, each digit double the one before",
                "1,247,776.28", f -> f.whole() >= 100 && (f.leading(3) == 124 || f.leading(3) == 248)).explain(Why.start(3));
        list.add(DIGIT_PATTERNS, "born-in", "Born in", "The first four digits are a year from 1900 to 2099, like 1,987,452.10",
                "1,987,452.10", f -> f.whole() >= 1_000 && f.leading(4) >= 1_900 && f.leading(4) <= 2_099).explain(Why.start(4));
        list.add(DIGIT_PATTERNS, "stutter-start", "Stutter start", "The first two digits repeat right away, like 2,525,…",
                "1,515,410.59", f -> f.whole() >= 1_000 && f.digit(0) != f.digit(1)
                        && f.digit(2) == f.digit(0) && f.digit(3) == f.digit(1)).explain(Why.start(4));
        list.add(DIGIT_PATTERNS, "palindrome-start", "Palindrome start", "The first five digits read the same both ways, like 12,321,…",
                "1,232,108.47", f -> f.whole() >= 10_000 && f.digit(0) == f.digit(4) && f.digit(1) == f.digit(3)).explain(Why.start(5));
        list.add(DIGIT_PATTERNS, "opening-run", "Opening run", "The first five digits count up by 1, like 2,345,6…",
                "1,234,526.67", f -> {
                    if (f.whole() < 10_000) return false;
                    for (int i = 1; i < 5; i++) if (f.digit(i) != f.digit(i - 1) + 1) return false;
                    return true;
                }).explain(Why.start(5));
        // Every seven-figure roll starts with 1 on the ±2,000,000.00 range (added 2026-12-31).
        list.add(DIGIT_PATTERNS, "lone-one", "Lone one", "Seven figures, and the leading 1 is the only 1 in the number",
                "1,482,036.57", f -> f.whole() >= 1_000_000 && f.first() == 1 && f.count(1) == 1).explain(Why.count(1));
        list.add(DIGIT_PATTERNS, "echo-after-one", "Echo after one",
                "Seven figures, and the eight digits after the leading 1 read the same both ways, like 1,234,554.32", "1,234,554.32", f -> {
                    if (f.whole() < 1_000_000 || f.first() != 1) return false;
                    for (int i = 1; i <= 4; i++) if (f.digit(i) != f.digit(9 - i)) return false;
                    return true;
                }).explain(Why.finish(8));
        // The last three to five digits, across the decimal point. Each rule needs a real digit in
        // front of the decimals for every digit it reads, so 0.36 doesn't end 0, 3, 6.
        Set<Long> squareClosers = new java.util.HashSet<>();
        for (long r = 10; r <= 31; r++) squareClosers.add(r * r);
        list.add(DIGIT_PATTERNS, "square-closer", "Square closer", "The last three digits are a square, like ...1.44 (12 × 12) or ...7.29",
                "1,206,571.44", f -> f.whole() >= 1 && squareClosers.contains(f.trailing(3)))
                .explain(Why.finish(3).then(Why.say(f -> squareClosers.contains(f.trailing(3))
                        ? f.trailing(3) + " = " + (long) Math.sqrt(f.trailing(3)) + " × " + (long) Math.sqrt(f.trailing(3)) + "."
                        : f.trailing(3) + " isn't a square" + Why.squaresAround(f.trailing(3)) + ".")));
        list.add(DIGIT_PATTERNS, "times-finish", "Times finish", "The last digit is the two before it multiplied, like ...2.36 (2 × 3 = 6)",
                "1,180,532.36", f -> {
                    int n = f.len();
                    return f.whole() >= 1 && f.digit(n - 1) == f.digit(n - 3) * f.digit(n - 2);
                }).explain(Why.finish(3).then(Why.say(f -> {
                    int n = f.len();
                    return f.digit(n - 3) + " × " + f.digit(n - 2) + " = " + f.digit(n - 3) * f.digit(n - 2)
                            + ", and the last digit is " + f.digit(n - 1) + ".";
                })));
        list.add(DIGIT_PATTERNS, "steady-finish", "Steady finish",
                "The last three digits go up or down in equal steps of 2 or more, like ...3.57 or ...8.64", "1,604,913.57", f -> {
                    int n = f.len();
                    int step = f.digit(n - 2) - f.digit(n - 3);
                    return f.whole() >= 1 && Math.abs(step) >= 2 && f.digit(n - 1) - f.digit(n - 2) == step;
                }).explain(Why.finish(3).then(Why.say(f -> {
                    int n = f.len();
                    return "Steps of " + (f.digit(n - 2) - f.digit(n - 3)) + " and " + (f.digit(n - 1) - f.digit(n - 2)) + ".";
                })));
        list.add(DIGIT_PATTERNS, "doubling-finish", "Doubling finish", "Ends in 1.24 or 2.48, each digit double the one before",
                "1,530,872.48", f -> f.whole() >= 1 && (f.trailing(3) == 124 || f.trailing(3) == 248)).explain(Why.finish(3));
        list.add(DIGIT_PATTERNS, "rising-tail", "Rising tail", "The last four digits only go up, like ...13.69",
                "1,071,513.69", f -> {
                    if (f.whole() < 10) return false;
                    for (int i = f.len() - 3; i < f.len(); i++) if (f.digit(i) <= f.digit(i - 1)) return false;
                    return true;
                }).explain(Why.finish(4));
        list.add(DIGIT_PATTERNS, "year-end", "Year end", "The whole part ends in a year from 1900 to 2099, like 1,201,987.55",
                "1,201,987.55", f -> f.whole() % 10_000 >= 1_900 && f.whole() % 10_000 <= 2_099)
                .explain(Why.say(f -> "The whole part ends in " + String.format("%04d", f.whole() % 10_000) + "."));
        list.add(DIGIT_PATTERNS, "palindrome-finish", "Palindrome finish", "The last five digits read the same both ways, like ...123.21",
                "1,084,123.21", f -> {
                    int n = f.len();
                    return f.whole() >= 100 && f.digit(n - 5) == f.digit(n - 1) && f.digit(n - 4) == f.digit(n - 2);
                }).explain(Why.finish(5));
        list.add(DIGIT_PATTERNS, "closing-run", "Closing run", "The last five digits count up by 1, like ...345.67",
                "1,072,345.67", f -> f.whole() >= 100 && stepsBy(f, f.len() - 5, 5, 1)).explain(Why.finish(5));
        list.add(DIGIT_PATTERNS, "closing-countdown", "Closing countdown", "The last five digits count down by 1, like ...765.43",
                "1,108,765.43", f -> f.whole() >= 100 && stepsBy(f, f.len() - 5, 5, -1)).explain(Why.finish(5));
        // The middle digit: the 5th of nine (the hundreds digit), the 4th of seven, the 3rd of five.
        list.add(DIGIT_PATTERNS, "center-stage", "Center stage", "The middle digit is bigger than every other digit, like 1,234,951.02",
                "1,234,951.02", f -> {
                    int m = RollFacts.middle(f);
                    if (m < 0) return false;
                    for (int i = 0; i < f.len(); i++) if (i != m && f.digit(i) >= f.digit(m)) return false;
                    return true;
                }).explain(Why.middleBiggest());
        list.add(DIGIT_PATTERNS, "donut", "Donut", "The middle digit is 0, and it's the only 0, like 1,138,026.57",
                "1,138,026.57", f -> RollFacts.middle(f) >= 0 && f.digit(RollFacts.middle(f)) == 0 && f.count(0) == 1)
                .explain(Why.middleZero());
        list.add(DIGIT_PATTERNS, "halfway-house", "Halfway house",
                "The middle digit is the average of the first and last digits, like 1,125,395.75 (1 and 5 make 3)",
                "1,125,395.75", f -> RollFacts.middle(f) >= 0 && 2 * f.digit(RollFacts.middle(f)) == f.first() + f.last())
                .explain(Why.middleAverage());
        list.add(DIGIT_PATTERNS, "see-saw", "See-saw",
                "The digits left of the middle add up to the same as the digits right of it, like 1,279,662.47 (1+2+7+9 = 6+2+4+7)",
                "1,279,662.47", f -> {
                    int m = RollFacts.middle(f);
                    if (m < 0) return false;
                    int left = 0, right = 0;
                    for (int i = 0; i < m; i++) left += f.digit(i);
                    for (int i = m + 1; i < f.len(); i++) right += f.digit(i);
                    return left == right;
                }).explain(Why.middleBalance());
        list.add(DIGIT_PATTERNS, "triple-heart", "Triple heart", "The middle three digits are the same, like 1,017,772.58",
                "1,017,772.58", f -> {
                    int m = RollFacts.middle(f);
                    return m >= 0 && f.digit(m - 1) == f.digit(m) && f.digit(m) == f.digit(m + 1);
                }).explain(Why.middleThree());
        // The last digit (the hundredths), each one pairing with a leading-digit category above.
        list.add(DIGIT_PATTERNS, "underdog-finish", "Underdog finish", "The last digit is smaller than every other digit",
                "867,579.63", f -> {
                    if (f.len() < 3) return false;
                    for (int i = 0; i < f.len() - 1; i++) if (f.digit(i) <= f.last()) return false;
                    return true;
                }).explain(Why.smallestLast());
        list.add(DIGIT_PATTERNS, "means-what-it-says", "Means what it says",
                "The last digit is 3 to 9 and appears exactly that many times, like the three 3s in 1,505,243.33",
                "1,505,243.33", f -> f.last() >= 3 && f.count(f.last()) == f.last()).explain(Why.lastCount());
        list.add(DIGIT_PATTERNS, "tail-count", "Tail count",
                "It ends in exactly n of one digit and then n (2 or more), like the three 8s before the 3 in 1,105,688.83",
                "1,105,688.83", f -> {
                    int n = f.last(), end = f.len() - 1;
                    if (n < 2 || f.len() < n + 1) return false;
                    int d = f.digit(end - 1);
                    if (d == n) return false;
                    for (int i = end - n; i < end; i++) if (f.digit(i) != d) return false;
                    return end - n == 0 || f.digit(end - n - 1) != d;   // exactly n of them
                }).explain(Why.lastRun());
        list.add(DIGIT_PATTERNS, "count-to-the-end", "Count to the end",
                "It ends by counting up from 1 to its last digit: ...1.23, ...12.34 and so on", "1,075,812.34", f -> {
                    int n = f.last();
                    if (n < 3 || f.len() < n) return false;
                    for (int i = 0; i < n; i++) if (f.digit(f.len() - n + i) != i + 1) return false;
                    return true;
                }).explain(Why.lastCountUp());
        list.add(DIGIT_PATTERNS, "fibonacci-finish", "Fibonacci finish",
                "The last digit is the two digits before it added together, like 3 + 5 = 8 in ...3.58", "1,240,913.58",
                f -> f.len() >= 3 && f.last() == f.digit(f.len() - 3) + f.digit(f.len() - 2)).explain(Why.lastSum());
        list.add(DIGIT_PATTERNS, "last-of-its-kind", "Last of its kind",
                "The last digit is the only odd digit, or the only even one, like 486,402.67", "486,402.67", f -> {
                    if (f.len() < 3) return false;
                    int lastOdd = f.last() % 2;
                    for (int i = 0; i < f.len() - 1; i++) if (f.digit(i) % 2 == lastOdd) return false;
                    return true;
                }).explain(Why.lastParity());
        list.add(DIGIT_PATTERNS, "best-for-last", "Best for last", "The last digit is bigger than every other digit",
                "41,275.89", f -> {
                    for (int i = 0; i < f.len() - 1; i++) if (f.digit(i) >= f.last()) return false;
                    return true;
                }).explain(Why.biggestEnd(false));
        list.add(DIGIT_PATTERNS, "perfect-ten-ends", "Perfect ten ends", "The first and last digits add up to 10",
                "732,617.03", f -> f.first() + f.last() == 10).explain(Why.ends(1));
        list.add(DIGIT_PATTERNS, "picture-frame", "Picture frame",
                "The same digit at both ends, with a different digit repeated in between, like 7,999.97", "7,999.97",
                f -> f.len() >= 5 && f.first() == f.last() && allSame(f, 1, f.len() - 1) && f.digit(1) != f.first()).explain(Why.frame());
        list.add(DIGIT_PATTERNS, "half-and-half", "Half and half",
                "The first half is all one digit, the second half all another, like 666,655.55", "666,655.55",
                f -> f.len() >= 6 && f.len() % 2 == 0 && allSame(f, 0, f.len() / 2)
                        && allSame(f, f.len() / 2, f.len()) && f.first() != f.last()).explain(Why.halves());
    }

    private static void addSteps(CategoryList list) {
        list.add(DIGIT_PATTERNS, "giant-steps", "Giant steps", "Three digits climbing or falling by 3, like 147 or 852",
                "996,852.56", f -> longestStep(f, 3) >= 3 || longestStep(f, -3) >= 3).explain(Why.stepRun(3, -3));
        list.add(DIGIT_PATTERNS, "skip-count", "Skip count", "Four digits counting up by 2, like 2468 or 1357",
                "246,856.34", f -> longestStep(f, 2) >= 4).explain(Why.stepRun(2));
        list.add(DIGIT_PATTERNS, "skip-down", "Skip down", "Four digits counting down by 2, like 8642", "208,642.68",
                f -> longestStep(f, -2) >= 4).explain(Why.stepRun(-2));
        list.add(DIGIT_PATTERNS, "hidden-staircase", "Hidden staircase", "Every other digit counts up: 4_5_6_7",
                "415,569.71", f -> f.len() >= 7 && f.digit(2) == f.digit(0) + 1 && f.digit(4) == f.digit(2) + 1
                        && f.digit(6) == f.digit(4) + 1).explain(Why.everyOther());
        list.add(DIGIT_PATTERNS, "smooth-ride", "Smooth ride", "Six or more digits; neighbors never differ by more than 1",
                "545,555.66", f -> everyGap(f, 6, gap -> gap <= 1)).explain(Why.steps());
        list.add(DIGIT_PATTERNS, "leapfrog", "Leapfrog", "Every digit jumps at least 5 from the one before",
                "382,918.09", f -> everyGap(f, 5, gap -> gap >= 5)).explain(Why.steps());
        list.add(DIGIT_PATTERNS, "neighbors", "Neighbors", "Every digit is exactly 1 away from the one before",
                "32,123.45", f -> everyGap(f, 6, gap -> gap == 1)).explain(Why.steps());
        list.add(DIGIT_PATTERNS, "two-step", "Two-step", "Every digit is exactly 2 away from the one before",
                "46,424.64", f -> everyGap(f, 5, gap -> gap == 2)).explain(Why.steps());
        list.add(DIGIT_PATTERNS, "climbing-pairs", "Climbing pairs", "The last eight digits read in pairs, each pair bigger: 14|15|42|69",
                "141,542.69", f -> f.len() >= 8 && pair8(f, 0) < pair8(f, 1) && pair8(f, 1) < pair8(f, 2)
                        && pair8(f, 2) < pair8(f, 3)).explain(Why.lastEightPairs());
        list.add(DIGIT_PATTERNS, "falling-pairs", "Falling pairs", "The last eight digits read in pairs, each pair smaller: 66|40|22|07",
                "664,022.07", f -> f.len() >= 8 && pair8(f, 0) > pair8(f, 1) && pair8(f, 1) > pair8(f, 2)
                        && pair8(f, 2) > pair8(f, 3)).explain(Why.lastEightPairs());
        list.add(DIGIT_PATTERNS, "narrow-band", "Narrow band", "Eight or more digits, all within 2 of each other",
                "423,232.24", f -> f.len() >= 8 && f.maxDigit() - f.minDigit() <= 2).explain(Why.sorted());
        list.add(DIGIT_PATTERNS, "flat-line", "Flat line", "Eight or more digits using only two neighboring values, like 5 and 6",
                "565,655.65", f -> f.len() >= 8 && f.maxDigit() - f.minDigit() <= 1).explain(Why.sorted());
    }

    private static void addRepeatsAndShapes(CategoryList list) {
        list.add(DIGIT_PATTERNS, "hidden-palindrome", "Hidden palindrome",
                "Five digits in a row that read the same both ways", "464,474.44", f -> palindromeInside(f, 5)).explain(Why.palindromeInside(5));
        list.add(DIGIT_PATTERNS, "long-hidden-palindrome", "Long hidden palindrome",
                "Six digits in a row that read the same both ways", "623,044.03", f -> palindromeInside(f, 6)).explain(Why.palindromeInside(6));
        list.add(DIGIT_PATTERNS, "whole-palindrome", "Whole palindrome",
                "The whole part (100 or more) reads the same both ways", "12,321.48",
                f -> f.whole() >= 100 && NumberSets.isPalindrome(f.whole())).explain(Why.mirrorWhole());
        list.add(DIGIT_PATTERNS, "triple-loop", "Triple loop", "A block of three digits repeating, like 621 621 6",
                "62,162.16", f -> {
                    if (f.len() < 6 || f.distinct() == 1) return false;
                    for (int i = 3; i < f.len(); i++) if (f.digit(i) != f.digit(i - 3)) return false;
                    return true;
                }).explain(Why.period(3));
        list.add(DIGIT_PATTERNS, "three-peat", "Three-peat", "The same pair of different digits appears three times",
                "780,380.80", f -> {
                    String s = f.digits();
                    for (int i = 0; i + 1 < s.length(); i++) {
                        if (s.charAt(i) == s.charAt(i + 1)) continue;
                        String pair = s.substring(i, i + 2);
                        int times = 0;
                        for (int at = s.indexOf(pair); at >= 0; at = s.indexOf(pair, at + 1)) times++;
                        if (times >= 3) return true;
                    }
                    return false;
                }).explain(Why.repeatedPair());
        list.add(DIGIT_PATTERNS, "mirror-nines", "Mirror nines", "Each digit and its mirror partner add up to 9: 8,490.51",
                "8,490.51", f -> {
                    if (f.len() < 4 || f.len() % 2 != 0) return false;
                    for (int i = 0; i < f.len() / 2; i++) if (f.digit(i) + f.digit(f.len() - 1 - i) != 9) return false;
                    return true;
                }).explain(Why.mirrorSums());
        list.add(DIGIT_PATTERNS, "split-personality", "Split personality",
                "The first half of the digits are all odd, the second half all even (a millions digit is left out)", "153,146.80", f -> {
                    int from = Why.eightFrom(f), n = f.len() - from;
                    if (n < 6 || n % 2 != 0) return false;
                    for (int i = 0; i < n; i++) if ((f.digit(from + i) % 2 == 1) != (i < n / 2)) return false;
                    return true;
                }).explain(Why.lastEightParity());
        list.add(DIGIT_PATTERNS, "rocky-road", "Rocky road", "At least three peaks: digits higher than both neighbors",
                "685,187.86", f -> {
                    int peaks = 0;
                    for (int i = 1; i + 1 < f.len(); i++) {
                        if (f.digit(i) > f.digit(i - 1) && f.digit(i) > f.digit(i + 1)) peaks++;
                    }
                    return peaks >= 3;
                }).explain(Why.steps());
        list.add(DIGIT_PATTERNS, "mountain-range", "Mountain range", "At least four peaks: digits higher than both neighbors, like 1,918,171.61",
                "1,918,171.61", f -> {
                    int peaks = 0;
                    for (int i = 1; i + 1 < f.len(); i++) {
                        if (f.digit(i) > f.digit(i - 1) && f.digit(i) > f.digit(i + 1)) peaks++;
                    }
                    return peaks >= 4;
                }).explain(Why.steps());
        list.add(DIGIT_PATTERNS, "plateau", "Plateau", "Climbs, stays flat at the top, then falls", "23,799.10",
                f -> flatTopOrBottom(f, true)).explain(Why.steps());
        list.add(DIGIT_PATTERNS, "bowl", "Bowl", "Falls, stays flat at the bottom, then climbs", "41,000.49",
                f -> flatTopOrBottom(f, false)).explain(Why.steps());
    }

    // ---------------------------------------------------------------- helpers

    /** How many separate runs of the same digit are at least {@code k} long. */
    private static int runsOfAtLeast(RollFacts f, int k) {
        int runs = 0;
        int length = 1;
        for (int i = 1; i <= f.len(); i++) {
            if (i < f.len() && f.digit(i) == f.digit(i - 1)) {
                length++;
            } else {
                if (length >= k) runs++;
                length = 1;
            }
        }
        return runs;
    }

    /** A run of 3 or more, plus another separate run of 2 or more. */
    private static boolean isFullHouse(RollFacts f) {
        return runsOfAtLeast(f, 3) >= 1 && runsOfAtLeast(f, 2) >= 2;
    }

    /** Digits from (inclusive) to (exclusive) are all the same. */
    private static boolean allSame(RollFacts f, int from, int to) {
        for (int i = from + 1; i < to; i++) if (f.digit(i) != f.digit(from)) return false;
        return true;
    }

    /** {@code count} digits starting at {@code from}, each {@code step} more than the one before. */
    private static boolean stepsBy(RollFacts f, int from, int count, int step) {
        if (from < 0 || from + count > f.len()) return false;
        for (int i = from + 1; i < from + count; i++) if (f.digit(i) - f.digit(i - 1) != step) return false;
        return true;
    }

    /** The longest stretch of digits where each is {@code step} more than the one before. */
    private static int longestStep(RollFacts f, int step) {
        int best = 1;
        int length = 1;
        for (int i = 1; i < f.len(); i++) {
            length = f.digit(i) - f.digit(i - 1) == step ? length + 1 : 1;
            best = Math.max(best, length);
        }
        return best;
    }

    /** At least {@code minLength} digits, and every gap between neighbors passes the test. */
    private static boolean everyGap(RollFacts f, int minLength, java.util.function.IntPredicate test) {
        if (f.len() < minLength) return false;
        for (int i = 1; i < f.len(); i++) if (!test.test(Math.abs(f.digit(i) - f.digit(i - 1)))) return false;
        return true;
    }

    /** The two digits at i and i+1 read as one number: 4 and 2 → 42. */
    private static int pair(RollFacts f, int i) {
        return f.digit(i) * 10 + f.digit(i + 1);
    }

    /** The k-th pair (0 to 3) of the last eight digits: on a nine-digit roll the first digit is left out. */
    private static int pair8(RollFacts f, int k) {
        return pair(f, Why.eightFrom(f) + 2 * k);
    }

    /** Some {@code k} digits in a row read the same forwards and backwards. */
    private static boolean palindromeInside(RollFacts f, int k) {
        for (int start = 0; start + k <= f.len(); start++) {
            boolean same = true;
            for (int i = 0; i < k / 2 && same; i++) same = f.digit(start + i) == f.digit(start + k - 1 - i);
            if (same) return true;
        }
        return false;
    }

    /**
     * Plateau (top = true): climbs at least 2 steps, stays flat, then falls at least 2 steps.
     * Bowl (top = false): the same upside down.
     */
    private static boolean flatTopOrBottom(RollFacts f, boolean top) {
        int sign = top ? 1 : -1;
        int n = f.len();
        int i = 1;
        while (i < n && Integer.signum(f.digit(i) - f.digit(i - 1)) == sign) i++;
        if (i < 3) return false;
        int flatStart = i;
        while (i < n && f.digit(i) == f.digit(i - 1)) i++;
        if (i == flatStart) return false;
        int downStart = i;
        while (i < n && Integer.signum(f.digit(i) - f.digit(i - 1)) == -sign) i++;
        return i == n && i - downStart >= 2;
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

    // ---------------------------------------------------------------- tier fillers (added 2026-12-19)

    private static void addTierFillers(CategoryList list) {
        list.add(DIGIT_PATTERNS, "loopy", "Loopy", "Every digit has a closed loop: only 0, 6, 8 and 9 (three digits or more)",
                "98,890.80", f -> f.len() >= 3 && f.allDigits(d -> d == 0 || d == 6 || d == 8 || d == 9)).explain(Why.everyDigit("0, 6, 8 or 9", x -> x == 0 || x == 6 || x == 8 || x == 9));
        list.add(DIGIT_PATTERNS, "pair-steps", "Pair steps", "The last eight digits read in pairs go up or down by the same step: 12|24|36|48",
                "122,436.48", f -> {
                    if (f.len() < 8) return false;
                    int step = pair8(f, 1) - pair8(f, 0);
                    return step != 0 && pair8(f, 2) - pair8(f, 1) == step && pair8(f, 3) - pair8(f, 2) == step;
                }).explain(Why.lastEightPairs());
        java.util.Set<Integer> squares = java.util.Set.of(0, 1, 4, 9, 16, 25, 36, 49, 64, 81);
        list.add(DIGIT_PATTERNS, "square-tiles", "Square tiles", "The last eight digits read in pairs are all perfect squares: 25|64|81|09",
                "256,481.09", f -> {
                    if (f.len() < 8) return false;
                    for (int k = 0; k < 4; k++) if (!squares.contains(pair8(f, k))) return false;
                    return true;
                }).explain(Why.lastEightPairs());
        list.add(DIGIT_PATTERNS, "three-six-nine", "Three six nine", "Every digit is 3, 6 or 9 (three digits or more)",
                "96,993.69", f -> f.len() >= 3 && f.allDigits(d -> d == 3 || d == 6 || d == 9)).explain(Why.everyDigit("3, 6 or 9", x -> x == 3 || x == 6 || x == 9));
    }

    // ---------------------------------------------------------------- similar ideas (added 2026-12-19)

    private static void addSimilarIdeas(CategoryList list) {
        list.add(DIGIT_PATTERNS, "slot-machine", "Slot machine", "Has 777 in it", "17,773.20", f -> f.contains("777")).explain(Why.contains("777"));
        list.add(DIGIT_PATTERNS, "beast-inside", "Beast inside", "Has 666 in it", "258,666.64", f -> f.contains("666")).explain(Why.contains("666"));
        list.add(DIGIT_PATTERNS, "round-trip", "Round trip", "Ends with its first three digits again (six digits or more)",
                "351,083.51", f -> f.len() >= 6 && f.digits().substring(0, 3).equals(f.digits().substring(f.len() - 3))).explain(Why.ends(3));
        list.add(DIGIT_PATTERNS, "six-of-a-kind", "Six of a kind", "At least six of the same digit anywhere", "262,223.22",
                f -> { for (int k = 0; k < 10; k++) if (f.count(k) >= 6) return true; return false; }).explain(Why.tally(c -> c >= 6));
        list.add(DIGIT_PATTERNS, "seven-of-a-kind", "Seven of a kind", "At least seven of the same digit anywhere", "1,113,116.11",
                f -> { for (int k = 0; k < 10; k++) if (f.count(k) >= 7) return true; return false; }).explain(Why.tally(c -> c >= 7));
        list.add(DIGIT_PATTERNS, "eight-of-a-kind", "Eight of a kind", "At least eight of the same digit anywhere", "1,114,111.11",
                f -> { for (int k = 0; k < 10; k++) if (f.count(k) >= 8) return true; return false; }).explain(Why.tally(c -> c >= 8));
        list.add(DIGIT_PATTERNS, "repdigit-floor", "Repdigit floor", "The whole part is all one digit (two digits or more), any decimals",
                "8,888.91", f -> f.whole() >= 10 && Long.toString(f.whole()).chars().distinct().count() == 1).explain(Why.wholePart());
        list.add(DIGIT_PATTERNS, "repeat-floor", "Repeat floor",
                "The whole part is one block of digits written twice, like 845,845 or 1,212 (any decimals)", "-845,845.92",
                f -> {
                    String w = Long.toString(f.whole());
                    int h = w.length() / 2;
                    return w.length() >= 4 && w.length() % 2 == 0 && w.substring(0, h).equals(w.substring(h));
                }).explain(Why.wholeHalves());
    }

    // ---------------------------------------------------------------- even-step fillers (added 2026-12-19)

    private static void addEvenStepFillers(CategoryList list) {
        list.add(DIGIT_PATTERNS, "counting-finish", "Counting finish", "The last three digits count up or down, like 4.56 or 7.65",
                "4,234.56", f -> {
                    String d = f.digits();
                    if (d.length() < 3) return false;
                    int a = d.charAt(d.length() - 3), b = d.charAt(d.length() - 2), c = d.charAt(d.length() - 1);
                    return (b - a == 1 && c - b == 1) || (a - b == 1 && b - c == 1);
                }).explain(Why.finish(3));
        list.add(DIGIT_PATTERNS, "bookend-sevens", "Bookend sevens", "Starts and ends with a 7", "7,312.07",
                f -> f.len() >= 2 && f.digit(0) == 7 && f.last() == 7).explain(Why.ends(1));
        list.add(DIGIT_PATTERNS, "steep-downhill", "Steep downhill", "Eight or more digits, each smaller than the one before", "976,532.10",
                f -> f.len() >= 8 && strictly(f.digits(), -1)).explain(Why.steps());
        list.add(DIGIT_PATTERNS, "steep-uphill", "Steep uphill", "Seven or eight digits, each bigger than the one before", "13,456.89",
                f -> f.len() >= 7 && strictly(f.digits(), 1)).explain(Why.steps());
    }

    /** Whether every digit is bigger (direction 1) or smaller (direction -1) than the one before it. */
    private static boolean strictly(String digits, int direction) {
        for (int i = 1; i < digits.length(); i++) {
            if (Integer.signum(digits.charAt(i) - digits.charAt(i - 1)) != direction) return false;
        }
        return true;
    }

    // ---------------------------------------------------------------- even-step fillers, batch 2 (added 2026-12-19)

    private static void addEvenStepFillersTwo(CategoryList list) {
        list.add(DIGIT_PATTERNS, "lucky-ticket", "Lucky ticket", "Of the last eight digits, the first four add up to the same as the last four",
                "123,443.21", f -> {
                    if (f.len() < 8) return false;
                    int o = Why.eightFrom(f);
                    return f.digit(o) + f.digit(o + 1) + f.digit(o + 2) + f.digit(o + 3)
                            == f.digit(o + 4) + f.digit(o + 5) + f.digit(o + 6) + f.digit(o + 7);
                }).explain(Why.lastEightHalves());
        list.add(DIGIT_PATTERNS, "double-start", "Double start", "Starts with a double, like 44", "44,190.27",
                f -> f.len() >= 2 && f.digit(0) == f.digit(1)).explain(Why.start(2));
    }

    // ---------------------------------------------------------------- even-step fillers, batch 3 (added 2026-12-19)

    private static void addEvenStepFillersThree(CategoryList list) {
        list.add(DIGIT_PATTERNS, "top-heavy", "Top heavy", "The first digit is bigger than the last", "8,401.25",
                f -> f.len() >= 2 && f.digit(0) > f.last()).explain(Why.ends(1));
        list.add(DIGIT_PATTERNS, "starts-with-123", "Starts with 123", "Four digits or more, starting 1, 2, 3", "123,908.41",
                f -> f.len() >= 4 && f.digits().startsWith("123")).explain(Why.start(3));
        list.add(DIGIT_PATTERNS, "count-to-five", "Count to five", "Has 12345 in it", "512,345.08", f -> f.contains("12345")).explain(Why.contains("12345"));
    }

    // ---------------------------------------------------------------- even-step fillers, batch 4 (added 2026-12-19)

    private static void addEvenStepFillersFour(CategoryList list) {
        list.add(DIGIT_PATTERNS, "count-down-five", "Count down from five", "Has 54321 in it", "154,321.09", f -> f.contains("54321")).explain(Why.contains("54321"));
    }

    // ---------------------------------------------------------------- eye-catchers (added 2026-12-20)
    // Patterns a player spots just by looking, found missing after a real roll of -845,845.92.

    private static void addEyeCatchers(CategoryList list) {
        list.add(DIGIT_PATTERNS, "next-in-line", "Next in line",
                "The whole part's last two comma groups are next-door numbers, like 245,246", "245,246.18",
                f -> f.whole() >= 100_000 && Math.abs(f.whole() / 1000 % 1000 - f.whole() % 1000) == 1).explain(Why.groups());
        list.add(DIGIT_PATTERNS, "shuffled-twin", "Shuffled twin",
                "The whole part's last two comma groups use the same digits in a different order, like 845,458", "845,458.31",
                f -> {
                    if (f.whole() < 100_000) return false;
                    char[] high = String.format("%03d", f.whole() / 1000 % 1000).toCharArray();
                    char[] low = String.format("%03d", f.whole() % 1000).toCharArray();
                    if (java.util.Arrays.equals(high, low)) return false;
                    java.util.Arrays.sort(high);
                    java.util.Arrays.sort(low);
                    return java.util.Arrays.equals(high, low);
                }).explain(Why.groups());
        list.add(DIGIT_PATTERNS, "block-party", "Block party",
                "Each comma group of the whole part is all one digit, two different digits, like 444,777", "444,777.21",
                f -> {
                    if (f.whole() < 10_000) return false;
                    String high = Long.toString(f.whole() / 1000), low = String.format("%03d", f.whole() % 1000);
                    return oneDigit(high) && oneDigit(low) && high.charAt(0) != low.charAt(0);
                }).explain(Why.groups());
        list.add(DIGIT_PATTERNS, "ping-pong-floor", "Ping-pong floor",
                "The whole part (four digits or more) takes turns between two digits, like 454,545", "454,545.12",
                f -> {
                    String w = Long.toString(f.whole());
                    if (w.length() < 4 || w.charAt(0) == w.charAt(1)) return false;
                    for (int i = 2; i < w.length(); i++) if (w.charAt(i) != w.charAt(i - 2)) return false;
                    return true;
                }).explain(Why.wholePart());
        list.add(DIGIT_PATTERNS, "nines-tail", "Nines tail",
                "The whole part ends in 999, just short of a round thousand, like 45,999", "45,999.20",
                f -> f.whole() >= 1000 && f.whole() % 1000 == 999).explain(Why.wholeEnding(3));
        list.add(DIGIT_PATTERNS, "ones-tail", "Zero-zero-one tail",
                "The whole part ends in 001, just past a round thousand, like 312,001", "312,001.47",
                f -> f.whole() >= 1000 && f.whole() % 1000 == 1).explain(Why.wholeEnding(3));
        list.add(DIGIT_PATTERNS, "zero-gap", "Zero gap",
                "Only zeros between the whole part's first and last digit, like 70,004", "70,004.66",
                f -> {
                    String w = Long.toString(f.whole());
                    if (w.length() < 4 || w.charAt(w.length() - 1) == '0') return false;
                    for (int i = 1; i < w.length() - 1; i++) if (w.charAt(i) != '0') return false;
                    return true;
                }).explain(Why.wholePart());
        list.add(DIGIT_PATTERNS, "spot-the-difference", "Spot the difference",
                "Every digit is the same except one, like 777,707.77 (four digits or more)", "777,707.77",
                f -> {
                    if (f.len() < 4 || f.distinct() != 2) return false;
                    for (int k = 0; k < 10; k++) if (f.count(k) == f.len() - 1) return true;
                    return false;
                }).explain(Why.tally(c -> c == 1));
        list.add(DIGIT_PATTERNS, "picket-fence", "Picket fence",
                "Seven digits or more, and every other digit is the same, like 717,273.74", "717,273.74",
                f -> {
                    if (f.len() < 7 || f.distinct() == 1) return false;
                    for (int start = 0; start < 2; start++) {
                        boolean fence = true;
                        for (int i = start + 2; i < f.len(); i += 2) if (f.digit(i) != f.digit(start)) { fence = false; break; }
                        if (fence) return true;
                    }
                    return false;
                }).explain(Why.everyOther());
    }

    private static boolean oneDigit(String s) {
        return s.chars().distinct().count() == 1;
    }

    // ---------------------------------------------------------------- extremes (added 2026-12-31)

    private static void addExtremes(CategoryList list) {
        list.add(DIGIT_PATTERNS, "eight-straight", "Eight straight", "Eight of the same digit in a row, one more than Seven up",
                "1,111,111.15", f -> f.longestRun() >= 8).explain(Why.sameRun());
        list.add(DIGIT_PATTERNS, "four-pair", "Four pair", "Four separate doubles, like 1,223,355.77", "1,223,355.77",
                f -> runsOfAtLeast(f, 2) >= 4).explain(Why.runs());
        list.add(DIGIT_PATTERNS, "pogo-stick", "Pogo stick", "Five digits or more, and every digit jumps at least 7 from the one before",
                "18,192.90", f -> everyGap(f, 5, gap -> gap >= 7)).explain(Why.steps());
    }

    // ---------------------------------------------------------------- more extremes (added 2027-01-01)
    // One step past the top of a ladder that already exists: Eight straight, Moonshot, Long hidden
    // palindrome, Two triples, Three-peat, Quad start/finish, Triple heart, Smooth ride and Pogo stick.

    private static void addMoreExtremes(CategoryList list) {
        list.add(DIGIT_PATTERNS, "nine-straight", "Nine straight", "Nine of the same digit in a row, one more than Eight straight",
                "1,111,111.11", f -> f.longestRun() >= 9).explain(Why.sameRun());
        list.add(DIGIT_PATTERNS, "full-climb", "Full climb", "All nine digits count up from 1: 1,234,567.89",
                "1,234,567.89", f -> f.longestUp() >= 9).explain(Why.stepRun(1));
        list.add(DIGIT_PATTERNS, "giant-hidden-palindrome", "Giant hidden palindrome",
                "Seven digits in a row that read the same both ways", "1,234,321.09", f -> palindromeInside(f, 7)).explain(Why.palindromeInside(7));
        list.add(DIGIT_PATTERNS, "triple-runs", "Triple runs", "Three separate runs of three, like 1,112,223.33",
                "1,112,223.33", f -> runsOfAtLeast(f, 3) >= 3).explain(Why.runs());
        list.add(DIGIT_PATTERNS, "four-peat", "Four-peat", "The same pair of different digits appears four times, like 1,272,727.27",
                "1,272,727.27", f -> {
                    String s = f.digits();
                    for (int i = 0; i + 1 < s.length(); i++) {
                        if (s.charAt(i) == s.charAt(i + 1)) continue;
                        String pair = s.substring(i, i + 2);
                        int times = 0;
                        for (int at = s.indexOf(pair); at >= 0; at = s.indexOf(pair, at + 1)) times++;
                        if (times >= 4) return true;
                    }
                    return false;
                }).explain(Why.repeatedPair());
        list.add(DIGIT_PATTERNS, "quint-start", "Quint start", "The first five digits are the same", "333,331.20",
                f -> f.len() >= 6 && allSame(f, 0, 5)).explain(Why.start(5));
        list.add(DIGIT_PATTERNS, "five-finish", "Five finish", "The last five digits are the same", "1,204,444.44",
                f -> f.len() >= 6 && allSame(f, f.len() - 5, f.len())).explain(Why.finish(5));
        list.add(DIGIT_PATTERNS, "heart-of-five", "Heart of five", "The middle five digits are the same, like 1,277,777.58",
                "1,277,777.58", f -> {
                    int m = RollFacts.middle(f);
                    return f.len() >= 7 && m >= 0 && allSame(f, m - 2, m + 3);
                }).explain(Why.middleFive());
        list.add(DIGIT_PATTERNS, "glassy", "Glassy", "Nine digits, and neighbors never differ by more than 1, like 1,012,112.32",
                "1,012,112.32", f -> everyGap(f, 9, gap -> gap <= 1)).explain(Why.steps());
        list.add(DIGIT_PATTERNS, "trampoline", "Trampoline", "Five digits or more, and every digit jumps at least 8 from the one before",
                "1,909,090.90", f -> everyGap(f, 5, gap -> gap >= 8)).explain(Why.steps());
    }
}
