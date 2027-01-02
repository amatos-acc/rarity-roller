package com.alexander.roller.rarity;

import static com.alexander.roller.rarity.Theme.DIGIT_MIX;
import static com.alexander.roller.rarity.Theme.DIGIT_PATTERNS;
import static com.alexander.roller.rarity.Theme.FAMOUS;
import static com.alexander.roller.rarity.Theme.MATH;
import static com.alexander.roller.rarity.Theme.ROUND_NUMBERS;

import java.util.function.IntPredicate;

/**
 * Categories added for the ±5,000,000.00 range (range Stage 4, 2026-12-28). Most read the
 * parts a big roll is written in: the thousands group, the ones group and the cents, as in
 * 3,|425|,|142|.|42|. They fill the tiers the wider range left short: Remarkable, Heroic,
 * Relic and Legendary.
 */
final class WideRangeCategories {

    private WideRangeCategories() {}

    static void addTo(CategoryList list) {
        addGroupMaths(list);
        addGroupPatterns(list);
        addDigitSets(list);
        addRoundMillions(list);
        addNineDigitShapes(list);
    }

    // ---------------------------------------------------------------- the parts of a big roll

    /** The thousands group: 3,425,142.42 → 425. */
    static int thousands(RollFacts f) {
        return (int) (f.whole() / 1_000 % 1_000);
    }

    /** The ones group, the whole part's last three digits: 3,425,142.42 → 142. */
    static int ones(RollFacts f) {
        return (int) (f.whole() % 1_000);
    }

    /** Group rules need a full thousands group, so the whole part needs six digits or more. */
    static boolean hasGroups(RollFacts f) {
        return f.whole() >= 100_000;
    }

    static String three(int group) {
        return String.format("%03d", group);
    }

    static String two(int cents) {
        return String.format("%02d", cents);
    }

    /** Shows the two comma groups (in two colours) and the cents. */
    static Explainer parts() {
        return (f, out) -> {
            if (!hasGroups(f)) {
                out.has("no full thousands group");
                out.line("The whole part, " + Why.n(f.whole()) + ", is under 100,000, so it has no full thousands group.");
                return;
            }
            int t = f.len() - 8;   // where the thousands group starts
            out.has("thousands " + three(thousands(f)) + ", ones " + three(ones(f)) + ", cents " + two(f.dec()));
            out.markRange(t, t + 3).markOther(t + 3, t + 6).markGroup(2, t + 6, t + 8);   // the cents in a third colour
            out.line("The thousands group is " + three(thousands(f)) + ", the ones group is " + three(ones(f))
                    + " and the cents are " + two(f.dec()) + ".");
        };
    }

    private static final int[] FIBONACCI = {0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987};

    static boolean fibonacci(int v) {
        for (int x : FIBONACCI) if (x == v) return true;
        return false;
    }

    static boolean square(int v) {
        int r = (int) Math.round(Math.sqrt(v));
        return r * r == v;
    }

    static boolean cube(int v) {
        int r = (int) Math.round(Math.cbrt(v));
        return r * r * r == v;
    }

    static boolean triangular(int v) {
        int n = (int) Math.round((Math.sqrt(8.0 * v + 1) - 1) / 2);
        return n * (n + 1) / 2 == v;
    }

    static boolean powerOfTwo(int v) {
        return v > 0 && (v & (v - 1)) == 0;
    }

    /** +1 for 345, −1 for 987, 0 for a group that doesn't count by one. */
    static int ladder(int group, int width) {
        int[] d = width == 3 ? new int[] {group / 100, group / 10 % 10, group % 10} : new int[] {group / 10, group % 10};
        int step = d[1] - d[0];
        if (step != 1 && step != -1) return 0;
        for (int i = 2; i < d.length; i++) if (d[i] - d[i - 1] != step) return 0;
        return step;
    }

    static String ladderText(int group, int width) {
        String g = width == 3 ? three(group) : two(group);
        int step = ladder(group, width);
        return g + (step > 0 ? " counts up by one" : step < 0 ? " counts down by one" : " doesn't count by one");
    }

    static String is(boolean yes, String what, String group) {
        return group + (yes ? " is " : " is not ") + what;
    }

    static String squareText(int v, String g) {
        int r = (int) Math.round(Math.sqrt(v));
        return square(v) ? g + " is a square (" + r + " × " + r + ")" : g + " is not a square" + Why.squaresAround(v);
    }

    static String cubeText(int v, String g) {
        int r = (int) Math.round(Math.cbrt(v));
        if (cube(v)) return g + " is a cube (" + r + " × " + r + " × " + r + ")";
        int c = (int) Math.floor(Math.cbrt(v + 0.5));
        return g + " is not a cube (" + c + "³ = " + c * c * c + ", " + (c + 1) + "³ = " + (c + 1) * (c + 1) * (c + 1) + ")";
    }

    static String triangleText(int v, String g) {
        int n = (int) Math.round((Math.sqrt(8.0 * v + 1) - 1) / 2);
        if (!triangular(v)) {
            int below = (int) Math.floor((Math.sqrt(8.0 * v + 1) - 1) / 2);
            return g + " is not triangular (it falls between " + below * (below + 1) / 2 + " and " + (below + 1) * (below + 2) / 2 + ")";
        }
        return g + (n == 0 ? " is triangular (0)" : n == 1 ? " is triangular (1)" : " is triangular (1 + 2 + … + " + n + ")");
    }

    static boolean repeated(int group) {
        return group % 111 == 0;
    }

    // ---------------------------------------------------------------- sums and products of groups

    private static void addGroupMaths(CategoryList list) {
        list.add(MATH, "double-group", "Double group", "The ones group is double the thousands group, like 1,214,428",
                "1,214,428.30", f -> hasGroups(f) && thousands(f) >= 1 && ones(f) == 2 * thousands(f))
                .explain(parts().then(Why.say(f -> "2 × " + thousands(f) + " = " + 2 * thousands(f) + ".")));
        list.add(MATH, "bridge", "Bridge", "The thousands group is the millions digit plus the ones group, like 1,965,964 (1 + 964)",
                "1,965,964.22", f -> f.whole() >= 1_000_000 && thousands(f) == f.first() + ones(f))
                .explain(parts().then(Why.say(f -> f.whole() < 1_000_000 ? "It has no millions digit."
                        : f.first() + " + " + ones(f) + " = " + (f.first() + ones(f)) + ".")));
        list.add(MATH, "half-group", "Half group", "The ones group is half the thousands group, like 1,428,214",
                "1,428,214.06", f -> hasGroups(f) && ones(f) >= 1 && thousands(f) == 2 * ones(f))
                .explain(parts().then(Why.say(f -> thousands(f) + " ÷ 2 = " + Why.n(thousands(f) / 2)
                        + (thousands(f) % 2 == 0 ? "." : ", remainder 1."))));
        list.add(MATH, "triple-group", "Triple group", "The ones group is triple the thousands group, like 1,121,363",
                "1,121,363.75", f -> hasGroups(f) && thousands(f) >= 1 && ones(f) == 3 * thousands(f))
                .explain(parts().then(Why.say(f -> "3 × " + thousands(f) + " = " + 3 * thousands(f) + ".")));
        list.add(MATH, "cents-squared", "Cents squared", "The ones group is the cents squared (.04 or more), like 1,018,144.12",
                "1,018,144.12", f -> f.whole() >= 1_000 && f.dec() >= 4 && ones(f) == f.dec() * f.dec())
                .explain(Why.wholeAndDecimals().then(Why.say(f -> f.dec() + " × " + f.dec() + " = " + f.dec() * f.dec()
                        + ", and the ones group is " + three(ones(f)) + "."))); 
        list.add(MATH, "square-then-cube", "Square then cube",
                "The thousands group is a perfect square and the ones group a perfect cube, like 1,144,125",
                "1,144,125.60", f -> hasGroups(f) && square(thousands(f)) && cube(ones(f)))
                .explain(parts().then(Why.say(f -> squareText(thousands(f), three(thousands(f))) + "; "
                        + cubeText(ones(f), three(ones(f))) + ".")));
        list.add(MATH, "cube-then-square", "Cube then square",
                "The thousands group is a perfect cube and the ones group a perfect square, like 1,343,256",
                "1,343,256.08", f -> hasGroups(f) && cube(thousands(f)) && square(ones(f)))
                .explain(parts().then(Why.say(f -> cubeText(thousands(f), three(thousands(f))) + "; "
                        + squareText(ones(f), three(ones(f))) + ".")));
        String fibs = "Fibonacci numbers up to 999: 0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987.";
        list.add(MATH, "fibonacci-groups", "Fibonacci groups",
                "Both comma groups are Fibonacci numbers (0, 1, 2, 3, 5, 8, 13 ... 987), like 1,233,987", "1,233,987.41",
                f -> hasGroups(f) && fibonacci(thousands(f)) && fibonacci(ones(f)))
                .explain(parts().then(Why.say(f -> fibs)).then(Why.say(f ->
                        is(fibonacci(thousands(f)), "one", three(thousands(f))) + "; "
                                + is(fibonacci(ones(f)), "one", three(ones(f))) + ".")));
        list.add(MATH, "triangle-trio", "Triangle trio",
                "Both comma groups and the cents are triangular numbers (0, 1, 3, 6, 10, 15 ...), like 1,210,105.36",
                "1,210,105.36", f -> hasGroups(f) && triangular(thousands(f)) && triangular(ones(f)) && triangular(f.dec()))
                .explain(parts().then(Why.say(f -> triangleText(thousands(f), three(thousands(f))) + "; "
                        + triangleText(ones(f), three(ones(f))) + "; " + triangleText(f.dec(), two(f.dec())) + ".")));
        list.add(MATH, "cube-echo", "Cube echo", "Both comma groups are the same perfect cube, like 1,343,343",
                "1,343,343.10", f -> hasGroups(f) && thousands(f) == ones(f) && cube(ones(f)))
                .explain(parts().then(Why.say(f -> (thousands(f) == ones(f) ? "The two groups match; " : "The two groups differ; ")
                        + cubeText(ones(f), three(ones(f))) + ".")));
        list.add(MATH, "fibonacci-echo", "Fibonacci echo", "Both comma groups are the same Fibonacci number, like 1,610,610",
                "1,610,610.15", f -> hasGroups(f) && thousands(f) == ones(f) && fibonacci(ones(f)))
                .explain(parts().then(Why.say(f -> fibs)).then(Why.say(f ->
                        (thousands(f) == ones(f) ? "The two groups match; " : "The two groups differ; ")
                                + is(fibonacci(ones(f)), "a Fibonacci number", three(ones(f))) + ".")));
        list.add(MATH, "power-trio", "Power trio",
                "Both comma groups and the cents are powers of two (1, 2, 4, 8 ... 512), like 1,128,512.64", "1,128,512.64",
                f -> hasGroups(f) && powerOfTwo(thousands(f)) && powerOfTwo(ones(f)) && powerOfTwo(f.dec()))
                .explain(parts().then(Why.say(f -> "Powers of two up to 999: 1, 2, 4, 8, 16, 32, 64, 128, 256, 512."))
                        .then(Why.say(f -> is(powerOfTwo(thousands(f)), "one", three(thousands(f))) + "; "
                                + is(powerOfTwo(ones(f)), "one", three(ones(f))) + "; "
                                + is(powerOfTwo(f.dec()), "one", two(f.dec())) + ".")));
    }

    // ---------------------------------------------------------------- how the groups look

    private static void addGroupPatterns(CategoryList list) {
        list.add(DIGIT_PATTERNS, "ladder-groups", "Ladder groups",
                "Both comma groups count by one, up or down, like 1,345,987", "1,345,987.10",
                f -> hasGroups(f) && ladder(thousands(f), 3) != 0 && ladder(ones(f), 3) != 0)
                .explain(parts().then(Why.say(f -> ladderText(thousands(f), 3) + "; " + ladderText(ones(f), 3) + ".")));
        list.add(DIGIT_PATTERNS, "climbing-trio", "Climbing trio",
                "Both comma groups and the cents count up by one, like 1,345,678.89", "1,345,678.89",
                f -> hasGroups(f) && ladder(thousands(f), 3) == 1 && ladder(ones(f), 3) == 1 && ladder(f.dec(), 2) == 1)
                .explain(parts().then(Why.say(f -> ladderText(thousands(f), 3) + "; " + ladderText(ones(f), 3) + "; "
                        + ladderText(f.dec(), 2) + ".")));
        list.add(DIGIT_PATTERNS, "falling-trio", "Falling trio",
                "Both comma groups and the cents count down by one, like 1,876,543.21", "1,876,543.21",
                f -> hasGroups(f) && ladder(thousands(f), 3) == -1 && ladder(ones(f), 3) == -1 && ladder(f.dec(), 2) == -1)
                .explain(parts().then(Why.say(f -> ladderText(thousands(f), 3) + "; " + ladderText(ones(f), 3) + "; "
                        + ladderText(f.dec(), 2) + ".")));
        list.add(DIGIT_PATTERNS, "whole-echo", "Whole echo", "A whole number whose two comma groups match, like 1,618,618.00",
                "1,618,618.00", f -> hasGroups(f) && thousands(f) == ones(f) && f.dec() == 0)
                .explain(parts().then(Why.say(f -> (thousands(f) == ones(f) ? "The two groups match" : "The two groups differ")
                        + (f.dec() == 0 ? ", and there are no cents." : ", and the cents are not .00."))));
        list.add(DIGIT_PATTERNS, "broken-record", "Broken record",
                "The two comma groups match, and the cents start them again, like 1,425,425.42", "1,425,425.42",
                f -> hasGroups(f) && thousands(f) == ones(f) && f.dec() == thousands(f) / 10)
                .explain(parts().then(Why.say(f -> (thousands(f) == ones(f) ? "The two groups match" : "The two groups differ")
                        + "; the group starts with " + two(thousands(f) / 10) + " and the cents are " + two(f.dec()) + ".")));
        list.add(DIGIT_PATTERNS, "twin-triples", "Twin triples", "Both comma groups are the same digit three times, like 1,555,555",
                "1,555,555.08", f -> hasGroups(f) && thousands(f) == ones(f) && repeated(ones(f)))
                .explain(parts());
        list.add(DIGIT_PATTERNS, "stacked-triples", "Stacked triples",
                "Each comma group is one digit three times, and the cents one digit twice, like 1,222,777.33", "1,222,777.33",
                f -> hasGroups(f) && repeated(thousands(f)) && repeated(ones(f)) && f.dec() % 11 == 0)
                .explain(parts());
        list.add(DIGIT_PATTERNS, "cents-echoed", "Cents echoed",
                "The cents appear inside both comma groups, like 1,425,142.42", "1,425,142.42",
                f -> hasGroups(f) && inside(thousands(f), f.dec()) && inside(ones(f), f.dec()))
                .explain(parts().then(Why.say(f -> "The cents, " + two(f.dec()) + ", are "
                        + (inside(thousands(f), f.dec()) ? "" : "not ") + "in " + three(thousands(f)) + " and "
                        + (inside(ones(f), f.dec()) ? "" : "not ") + "in " + three(ones(f)) + ".")));
        list.add(DIGIT_PATTERNS, "block-steps", "Block steps",
                "Each comma group and the cents is one repeated digit, each one higher (or each one lower) than the last, like 1,222,333.44",
                "1,222,333.44", WideRangeCategories::isBlockSteps).explain(parts());
    }

    /** Whether the two cents digits appear side by side in a three-digit group. */
    static boolean inside(int group, int cents) {
        return group / 10 == cents || group % 100 == cents;
    }

    /** 1,222,333.44 or 222,333.44, or counting down: 4,333,222.11. */
    static boolean isBlockSteps(RollFacts f) {
        if (!hasGroups(f) || !repeated(thousands(f)) || !repeated(ones(f)) || f.dec() % 11 != 0) return false;
        int t = thousands(f) % 10, o = ones(f) % 10, c = f.dec() % 10;
        int step = o - t;
        if ((step != 1 && step != -1) || c - o != step) return false;
        return f.whole() < 1_000_000 || f.whole() / 1_000_000 == t - step;   // the millions digit steps too
    }

    // ---------------------------------------------------------------- which digits are used

    private static void addDigitSets(CategoryList list) {
        digitSet(list, "low-notes", "Low notes", "Every digit is 0 to 3", "1,102,231.20", "0 to 3", d -> d <= 3);
        digitSet(list, "middle-notes", "Middle notes", "Every digit is 3 to 6", "563,345.66", "3 to 6", d -> d >= 3 && d <= 6);
        // Every digit 2, 3, 5 or 7 is already "Prime parts", so it isn't added again here.
        list.add(DIGIT_MIX, "tens-all-round", "Tens all round",
                "Both comma groups and the cents each add up to 10, like 1,253,370.46", "1,253,370.46",
                f -> hasGroups(f) && digitSum(thousands(f)) == 10 && digitSum(ones(f)) == 10 && digitSum(f.dec()) == 10)
                .explain(parts().then(Why.say(f -> sumText(three(thousands(f))) + "; " + sumText(three(ones(f))) + "; "
                        + sumText(two(f.dec())) + ".")));
    }

    private static void digitSet(CategoryList list, String id, String name, String description, String example,
                                 String what, IntPredicate test) {
        list.add(DIGIT_MIX, id, name, description, example, f -> {
            for (int i = 0; i < f.len(); i++) if (!test.test(f.digit(i))) return false;
            return true;
        }).explain(Why.everyDigit(what, test));
    }

    static int digitSum(int v) {
        int s = 0;
        for (; v > 0; v /= 10) s += v % 10;
        return s;
    }

    /** "2 + 5 + 3 = 10" for "253". */
    static String sumText(String digits) {
        int s = 0;
        StringBuilder sb = new StringBuilder();
        for (char c : digits.toCharArray()) {
            if (!sb.isEmpty()) sb.append(" + ");
            sb.append(c);
            s += c - '0';
        }
        return sb + " = " + s;
    }

    // ---------------------------------------------------------------- near the round millions

    private static void addRoundMillions(CategoryList list) {
        list.add(ROUND_NUMBERS, "hundred-thousand-mark", "Hundred-thousand mark",
                "The whole part is a multiple of 100,000 (100,000 or more), any decimals", "1,400,000.57",
                f -> f.whole() >= 100_000 && f.whole() % 100_000 == 0)
                .explain(Why.divides(Why.Source.WHOLE_PART, 100_000));
        list.add(ROUND_NUMBERS, "hollow-million", "Hollow million",
                "Seven figures with an empty thousands group (000) and no cents, like 1,000,482.00", "1,000,482.00",
                f -> f.whole() >= 1_000_000 && thousands(f) == 0 && f.dec() == 0).explain(parts());
        list.add(ROUND_NUMBERS, "near-a-million", "Near a million",
                "Within 5.00 of a whole million (1,000,000 or 2,000,000), but not on it", "1,999,996.40",
                f -> fromAMillion(f) > 0 && fromAMillion(f) <= 500).explain(Why.nearestMultiple(1_000_000));
        list.add(ROUND_NUMBERS, "nickel-from-a-million", "Nickel from a million",
                "Within 0.05 of a whole million, but not on it, like 1,999,999.97", "1,999,999.97",
                f -> fromAMillion(f) > 0 && fromAMillion(f) <= 5).explain(Why.nearestMultiple(1_000_000));
        list.add(ROUND_NUMBERS, "penny-from-a-million", "Penny from a million",
                "Exactly 0.01 from a whole million, like 1,999,999.99 or 1,000,000.01", "1,999,999.99",
                f -> fromAMillion(f) == 1).explain(Why.nearestMultiple(1_000_000));
    }

    /** How far from the nearest whole million (1,000,000 or more), in hundredths; -1 below 500,000. */
    static long fromAMillion(RollFacts f) {
        if (f.abs() < 50_000_000L) return -1;
        long million = 100_000_000L;
        long nearest = Math.round((double) f.abs() / million) * million;
        return Math.abs(f.abs() - nearest);
    }

    // ---------------------------------------------------------------- nine-digit shapes

    private static void addNineDigitShapes(CategoryList list) {
        list.add(DIGIT_PATTERNS, "perfect-peak", "Perfect peak",
                "Eight or nine digits that climb by one to a peak, then fall by one: 1,234,543.21", "1,234,543.21",
                f -> f.len() >= 8 && turns(f, 1, -1)).explain(Why.steps());
        list.add(DIGIT_PATTERNS, "odometer", "Odometer",
                "Eight or nine digits, each one more than the last (9 goes round to 0), or each one less: 567,890.12",
                "567,890.12", f -> f.len() >= 8 && (dial(f, 1) || dial(f, 9)))
                .explain(Why.steps().then(Why.say(f -> "On a dial, 9 goes round to 0, so 9 → 0 is one step up and 0 → 9 one step down.")));
        list.add(DIGIT_PATTERNS, "ping-pong-nine", "Ping-pong nine", "Nine digits, two different digits taking turns: 1,010,101.01",
                "1,010,101.01", f -> {
                    if (f.len() != 9 || f.digit(0) == f.digit(1)) return false;
                    for (int i = 2; i < 9; i++) if (f.digit(i) != f.digit(i % 2)) return false;
                    return true;
                }).explain(Why.everyOther());
        list.add(DIGIT_PATTERNS, "front-runner", "Front runner", "Nine digits, all the same except the first: 1,444,444.44",
                "1,444,444.44", f -> f.len() == 9 && f.digit(1) != f.digit(0) && same(f, 1, 9)).explain(Why.runs());
        list.add(DIGIT_PATTERNS, "long-bookends", "Long bookends",
                "Nine digits: the first and last match, and every digit between is one other digit: 1,333,333.31", "1,333,333.31",
                f -> f.len() == 9 && f.digit(0) == f.digit(8) && f.digit(1) != f.digit(0) && same(f, 1, 8)).explain(Why.runs());
        list.add(DIGIT_PATTERNS, "two-halves", "Two halves",
                "Nine digits: four of one digit, then five of another (or five, then four): 1,111,100.00", "1,111,100.00",
                f -> f.len() == 9 && f.digit(0) != f.digit(8)
                        && ((same(f, 0, 4) && same(f, 4, 9)) || (same(f, 0, 5) && same(f, 5, 9)))).explain(Why.runs());
        list.exactly(FAMOUS, "famous-starts", "Famous starts",
                "All nine digits start a famous list: counting 1,234,567.89, Fibonacci 1,123,581.32, squares 1,491,625.36, "
                        + "cubes 1,827,641.25, triangles 1,361,015.21, doubling 1,248,163.26, odds 1,357,911.13, "
                        + "φ 1,618,033.98, √2 1,414,213.56 or √3 1,732,050.80",
                "1,491,625.36", "1,234,567.89", "1,123,581.32", "1,491,625.36", "1,827,641.25", "1,361,015.21", "1,248,163.26",
                "1,357,911.13", "1,618,033.98",
                "1,414,213.56", "1,732,050.80");
    }

    /** Digits from (included) to to (not included) are all the same. */
    static boolean same(RollFacts f, int from, int to) {
        for (int i = from + 1; i < to; i++) if (f.digit(i) != f.digit(from)) return false;
        return true;
    }

    /** Steps of first, then steps of second, each part at least one step long. */
    static boolean turns(RollFacts f, int first, int second) {
        int i = 1;
        while (i < f.len() && f.digit(i) - f.digit(i - 1) == first) i++;
        if (i == 1 || i == f.len()) return false;
        for (; i < f.len(); i++) if (f.digit(i) - f.digit(i - 1) != second) return false;
        return true;
    }

    /** Every step is +step on a 0-9 dial (1 = up by one, 9 = down by one). */
    static boolean dial(RollFacts f, int step) {
        for (int i = 1; i < f.len(); i++) if ((f.digit(i) - f.digit(i - 1) + 10) % 10 != step) return false;
        return true;
    }
}
