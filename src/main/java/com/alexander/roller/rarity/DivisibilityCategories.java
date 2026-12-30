package com.alexander.roller.rarity;

import static com.alexander.roller.rarity.Theme.*;

/** Divisibility: what the digits, read as one number, divide by. */
final class DivisibilityCategories {

    private DivisibilityCategories() {}

    static void addTo(CategoryList list) {
        list.add(DIVISIBILITY, "even-steven", "Even Steven", "Ends in an even digit", "1,204.38", f -> f.last() % 2 == 0).explain(Why.finish(1));
        list.add(DIVISIBILITY, "odd-one", "Odd one out", "Ends in an odd digit", "1,204.37", f -> f.last() % 2 == 1).explain(Why.finish(1));
        list.add(DIVISIBILITY, "prime-finish", "Prime finish", "Ends in 2, 3, 5 or 7", "4,512.37",
                f -> f.last() == 2 || f.last() == 3 || f.last() == 5 || f.last() == 7).explain(Why.finish(1));
        Object[][] divisors = {
                {3, "Trio", "-4,512.36"}, {4, "Four square", "4,512.36"}, {6, "Half dozen", "4,512.36"},
                {7, "Seven days", "7,012.18"}, {8, "Pieces of eight", "4,514.40"}, {9, "Nine lives", "4,512.33"},
                {11, "Legs eleven", "1,234.31"}, {12, "Dozen", "-4,512.36"}, {13, "Baker's dozen", "1,000.09"},
                {17, "Seventeen", "1,700.17"},
                {32, "Thirty-two", "3,200.64"}, {99, "Ninety-nine", "4,516.38"}, {365, "Year-round", "3,650.00"},
                {1024, "Kilobyte", "10,240.00"},
        };
        for (Object[] row : divisors) {
            int n = (int) row[0];
            list.add(DIVISIBILITY, "divisible-by-" + n, (String) row[1],
                    "The digits, read as one number, divide evenly by " + n, (String) row[2],
                    f -> f.abs() % n == 0).explain(Why.divides(Why.Source.ALL_DIGITS, n));
        }
        list.add(DIVISIBILITY, "prime-suspect", "Prime suspect", "The digits, read as one number, make a prime", "1,234.57",
                f -> NumberSets.isPrime(f.abs())).explain(Why.factors(Why.Source.ALL_DIGITS));
        list.add(DIVISIBILITY, "hidden-square", "Hidden square", "The digits, read as one number, make a perfect square", "15.21",
                f -> NumberSets.isPerfectPower(f.abs(), 2)).explain(Why.root(Why.Source.ALL_DIGITS, 2));
        list.add(DIVISIBILITY, "hidden-cube", "Hidden cube", "The digits, read as one number, make a perfect cube", "17.28",
                f -> NumberSets.isPerfectPower(f.abs(), 3)).explain(Why.root(Why.Source.ALL_DIGITS, 3));
        list.add(DIVISIBILITY, "hidden-power-of-two", "Hidden power of two",
                "The digits, read as one number, make a power of 2", "655.36",
                f -> f.abs() > 0 && Long.bitCount(f.abs()) == 1).explain(Why.powerOf(Why.Source.ALL_DIGITS, 2));

        addDivisors(list);
        addPuzzles(list);
        addEvenStepFillers(list);
    }

    // ---------------------------------------------------------------- batch 5 (added 2026-12-18)

    /** All the digits read as one number divide evenly by n: exactly 1 in n of all rolls. */
    private static void addDivisor(CategoryList list, String id, String name, String description, String example, long n) {
        list.add(DIVISIBILITY, id, name, description, example, f -> f.abs() % n == 0)
                .explain(Why.divides(Why.Source.ALL_DIGITS, n));
    }

    private static void addDivisors(CategoryList list) {
        addDivisor(list, "beastly", "Beastly", "The digits, read as one number, divide evenly by 666", "859,885.92", 666);
        addDivisor(list, "eightfold", "Eightfold", "The digits, read as one number, divide by every number 1 to 8 (840)",
                "4,275.60", 840);
        addDivisor(list, "lucky-and-unlucky", "Lucky and unlucky",
                "The digits, read as one number, divide by 7, 11 and 13 (1,001)", "227,227.00", 1_001);
        addDivisor(list, "minutes-in-a-day", "Minutes in a day", "The digits, read as one number, divide evenly by 1,440",
                "336,326.40", 1_440);
        addDivisor(list, "leap-cycle", "Leap cycle", "The digits, read as one number, divide by 1,461 (days in four years)",
                "4,383.00", 1_461);
        addDivisor(list, "tenfold", "Tenfold", "The digits, read as one number, divide by every number 1 to 10 (2,520)",
                "876,304.80", 2_520);
        addDivisor(list, "seconds-in-an-hour", "Seconds in an hour", "The digits, read as one number, divide evenly by 3,600",
                "72.00", 3_600);
        addDivisor(list, "hours-in-a-year", "Hours in a year", "The digits, read as one number, divide evenly by 8,760",
                "175.20", 8_760);
        addDivisor(list, "minutes-in-a-week", "Minutes in a week", "The digits, read as one number, divide evenly by 10,080",
                "112,593.60", 10_080);
        addDivisor(list, "twelvefold", "Twelvefold", "The digits, read as one number, divide by every number 1 to 12 (27,720)",
                "5,544.00", 27_720);
        addDivisor(list, "small-primes", "Small primes", "The digits, read as one number, divide by 2, 3, 5, 7, 11 and 13 (30,030)",
                "174,174.00", 30_030);
        addDivisor(list, "sixty-four-k", "64K", "The digits, read as one number, divide evenly by 65,536", "72,089.60", 65_536);
        addDivisor(list, "cyclic", "Cyclic", "The digits, read as one number, divide by 142,857, the famous cyclic number",
                "657,142.20", 142_857);
        addDivisor(list, "sixteenfold", "Sixteenfold",
                "The digits, read as one number, divide by every number 1 to 16 (720,720)", "28,828.80", 720_720);
    }

    private static void addPuzzles(CategoryList list) {
        list.add(DIVISIBILITY, "digit-divisor", "Digit divisor", "The digits, read as one number, divide by every digit in it (0s skipped)",
                "787,380.72", f -> {
                    long n = f.abs();
                    if (n == 0) return false;
                    for (long m = n; m > 0; m /= 10) {
                        long digit = m % 10;
                        if (digit != 0 && n % digit != 0) return false;
                    }
                    return true;
                }).explain(Why.byEachDigit(Why.Source.ALL_DIGITS));
        list.add(DIVISIBILITY, "sunzis-puzzle", "Sunzi's puzzle",
                "Leaves 2 when divided by 3, 3 when divided by 5 and 2 when divided by 7 (a 1,700-year-old puzzle)",
                "580,217.63", f -> f.abs() % 3 == 2 && f.abs() % 5 == 3 && f.abs() % 7 == 2).explain(Why.remainders(Why.Source.ALL_DIGITS, 3, 5, 7));
        list.add(DIVISIBILITY, "one-left-over", "One left over", "Leaves 1 when divided by any number from 2 to 10",
                "650,160.01", f -> f.abs() % 2_520 == 1).explain(Why.remainders(Why.Source.ALL_DIGITS, 2, 3, 4, 5, 6, 7, 8, 9, 10));
        list.add(DIVISIBILITY, "zuckerman", "Zuckerman", "Divides evenly by its digits multiplied together: 111,195 ÷ 45",
                "1,111.95", f -> {
                    long n = f.abs();
                    long product = 1;
                    for (long m = n; m > 0; m /= 10) product *= m % 10;
                    return n > 0 && product > 0 && n % product == 0;
                }).explain(Why.byDigitProduct(Why.Source.ALL_DIGITS));
        list.add(DIVISIBILITY, "reverse-multiple", "Reverse multiple", "A multiple of its own reverse: 8,712 = 4 × 2,178",
                "87.12", f -> {
                    long n = f.abs();
                    long reversed = NumberSets.reverse(n);
                    return n % 10 != 0 && reversed != n && n % reversed == 0;
                }).explain(Why.byReverse(Why.Source.ALL_DIGITS));
    }

    // ---------------------------------------------------------------- even-step fillers (added 2026-12-19)

    private static void addEvenStepFillers(CategoryList list) {
        Object[][] more = {{37, "Thirty-seven", "1,110.00"}, {42, "Forty-two", "4,200.42"}, {64, "Sixty-four", "6,400.64"}};
        for (Object[] row : more) {
            int n = (int) row[0];
            list.add(DIVISIBILITY, "divisible-by-" + n, (String) row[1],
                    "The digits, read as one number, divide evenly by " + n, (String) row[2],
                    f -> f.abs() % n == 0).explain(Why.divides(Why.Source.ALL_DIGITS, n));
        }
    }
}
