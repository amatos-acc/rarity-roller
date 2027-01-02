package com.alexander.roller.rarity;

import static com.alexander.roller.rarity.Theme.*;

import java.util.BitSet;
import java.util.Set;

/** Decimals: patterns in the two digits after the point, and how they relate to the whole part. */
final class DecimalCategories {

    private DecimalCategories() {}

    static void addTo(CategoryList list) {
        list.add(DECIMALS, "whole-number", "Whole number", "Ends in .00", "82,310.00", f -> f.dec() == 0).explain(Why.decimals());
        list.add(DECIMALS, "exactly-half", "Exactly half", "Ends in .50", "1,204.50", f -> f.dec() == 50).explain(Why.decimals());
        list.add(DECIMALS, "so-close", "So close", "Ends in .99", "63,001.99", f -> f.dec() == 99).explain(Why.decimals());
        list.add(DECIMALS, "quarters", "Quarters", "Ends in .00, .25, .50 or .75", "3,019.75", f -> f.dec() % 25 == 0).explain(Why.decimals());
        list.add(DECIMALS, "nickel-and-dime", "Nickel and dime", "Decimals are a multiple of .05", "12,345.65",
                f -> f.dec() % 5 == 0).explain(Why.decimals());
        list.add(DECIMALS, "dimes-only", "Dimes only", "Second decimal is 0, like .30", "88,201.30",
                f -> f.dec() % 10 == 0).explain(Why.decimals());
        list.add(DECIMALS, "twin-decimals", "Twin decimals", "Both decimals the same, like .44", "4,512.44",
                f -> f.tenths() == f.hundredthsDigit()).explain(Why.decimals());
        list.add(DECIMALS, "loose-change", "Loose change", "Decimals below .10", "52,118.06", f -> f.dec() < 10).explain(Why.decimals());
        list.add(DECIMALS, "almost-there", "Almost there", "Decimals of .90 or more", "-31,500.94", f -> f.dec() >= 90).explain(Why.decimals());
        list.add(DECIMALS, "big-spender", "Big spender", "Decimals of .50 or more", "7,120.83", f -> f.dec() >= 50).explain(Why.decimals());
        list.add(DECIMALS, "bargain", "Bargain", "Decimals below .50", "7,120.18", f -> f.dec() < 50).explain(Why.decimals());
        list.add(DECIMALS, "rising-finish", "Rising finish", "Second decimal bigger than the first, like .38", "60,215.38",
                f -> f.tenths() < f.hundredthsDigit()).explain(Why.decimals());
        list.add(DECIMALS, "falling-finish", "Falling finish", "Second decimal smaller than the first, like .83", "60,215.83",
                f -> f.tenths() > f.hundredthsDigit()).explain(Why.decimals());
        list.add(DECIMALS, "step-up", "Step up", "Decimals count up by one, like .45", "9,031.45",
                f -> f.hundredthsDigit() == f.tenths() + 1).explain(Why.decimals());
        list.add(DECIMALS, "step-down", "Step down", "Decimals count down by one, like .54", "9,031.54",
                f -> f.hundredthsDigit() == f.tenths() - 1).explain(Why.decimals());
        list.add(DECIMALS, "decimal-echo", "Decimal echo", "Decimals repeat the whole part's last two digits", "4,512.12",
                f -> f.whole() >= 10 && f.dec() == f.whole() % 100).explain(Why.lastTwoAndDecimals().then(Why.say(f -> "The whole part's last two digits: " + String.format("%02d", f.whole() % 100) + ".")));
        list.add(DECIMALS, "mirror-decimal", "Mirror decimal", "Decimals reverse the whole part's last two digits", "512.21",
                f -> f.whole() >= 10 && f.dec() == reverse2(f.whole() % 100)).explain(Why.lastTwoAndDecimals().then(Why.say(f -> "The whole part's last two digits, reversed: " + new StringBuilder(String.format("%02d", f.whole() % 100)).reverse() + ".")));
        list.add(DECIMALS, "self-aware", "Self-aware", "Decimals equal the sum of all the digits", "4,050.17",
                f -> f.dec() == f.sum()).explain(Why.wholeAndDecimals().then(Why.digitSum()));
        list.add(DECIMALS, "self-made", "Self-made", "The whole part equals the sum of all the digits", "12.45",
                f -> f.whole() == f.sum()).explain(Why.wholeAndDecimals().then(Why.digitSum()));
        list.add(DECIMALS, "twin-halves", "Twin halves", "The whole part and the decimals are the same, like 37.37", "37.37",
                f -> f.whole() == f.dec()).explain(Why.wholeAndDecimals());
        list.add(DECIMALS, "flip-side", "Flip side", "The decimals are the whole part reversed, like 37.73", "37.73",
                f -> f.whole() >= 10 && f.whole() <= 99 && f.dec() == reverse2(f.whole())).explain(Why.wholeAndDecimals().then(Why.say(f -> "The whole part reversed: " + Why.n(NumberSets.reverse(f.whole())) + ".")));
        list.add(DECIMALS, "square-root", "Square root", "The whole part is the decimals squared, like 144.12", "144.12",
                f -> f.whole() == (long) f.dec() * f.dec()).explain(Why.wholeAndDecimals().then(Why.say(f -> "The decimals squared: " + f.dec() + "² = " + Why.n((long) f.dec() * f.dec()) + ".")));
        BitSet fib = NumberSets.recurrence(0, 1);
        list.add(DECIMALS, "fibonacci-pair", "Fibonacci pair", "Both the whole part and the decimals are Fibonacci numbers",
                "6,765.34", f -> fib.get((int) f.whole()) && fib.get(f.dec())).explain(Why.andTheDecimals().then(Why.inSet(Why.Source.WHOLE_PART, NumberSets.recurrence(0, 1)).then(Why.say(f -> "The decimals, " + f.dec() + (NumberSets.recurrence(0, 1).get(f.dec()) ? ", are" : ", aren't") + " a Fibonacci number (0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89)."))));
        BitSet pow2 = NumberSets.powersOf(2);
        list.add(DECIMALS, "power-couple", "Power couple", "Both the whole part and the decimals are powers of 2",
                "65,536.16", f -> pow2.get((int) f.whole()) && pow2.get(f.dec())).explain(Why.andTheDecimals().then(Why.powerOf(Why.Source.WHOLE_PART, 2).then(Why.say(f -> "The decimals, " + f.dec() + (f.dec() > 0 && Integer.bitCount(f.dec()) == 1 ? ", are" : ", aren't") + " a power of 2 (1, 2, 4, 8, 16, 32 or 64)."))));
        list.add(DECIMALS, "cube-root", "Cube root", "The whole part is the decimals cubed, like 1,728.12 (12³)", "1,728.12",
                f -> f.whole() == (long) f.dec() * f.dec() * f.dec()).explain(Why.wholeAndDecimals().then(Why.say(f -> "The decimals cubed: " + f.dec() + "³ = " + Why.n((long) f.dec() * f.dec() * f.dec()) + ".")));
        list.add(DECIMALS, "times-table", "Times table", "The whole part is the two decimal digits multiplied, like 56.78 (7 × 8)",
                "56.78", f -> f.hundredthsDigit() > 0 && f.tenths() > 0
                        && f.whole() == (long) f.tenths() * f.hundredthsDigit()).explain(Why.wholeAndDecimals().then(Why.say(f -> f.tenths() + " × " + f.hundredthsDigit() + " = " + f.tenths() * f.hundredthsDigit() + ".")));
        list.add(DECIMALS, "power-play", "Power play",
                "The whole part is the first decimal digit to the power of the second, like 81.34 (3⁴)", "81.34",
                f -> f.hundredthsDigit() > 0 && f.tenths() > 0 && f.whole() == power(f.tenths(), f.hundredthsDigit())).explain(Why.wholeAndDecimals().then(Why.say(f -> f.tenths() + " to the power of " + f.hundredthsDigit() + " is " + Why.n((long) Math.pow(f.tenths(), f.hundredthsDigit())) + ".")));
        list.add(DECIMALS, "sum-squared", "Sum squared", "The whole part is the sum of all the digits, squared, like 324.18",
                "324.18", f -> f.whole() > 0 && f.whole() == (long) f.sum() * f.sum()).explain(Why.wholePart());

        addCents(list);
        addCentsAndWholePart(list);
        addCentsAndTheEnds(list);
        addPrices(list);
        addTimesAndDates(list);
        addWholePartFromDecimals(list);
        addEvenStepFillers(list);
        addEvenStepFillersTwo(list);
        addThemeGaps(list);
    }

    // ---------------------------------------------------------------- batch 3 (added 2026-12-18)

    private static final Set<Integer> PRIME_CENTS = Set.of(2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47,
            53, 59, 61, 67, 71, 73, 79, 83, 89, 97);
    private static final Set<Integer> SEVENTHS = Set.of(14, 29, 43, 57, 71, 86);
    private static final Set<Integer> TRIANGULAR_CENTS = Set.of(1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 66, 78, 91);
    private static final Set<Integer> FIBONACCI_CENTS = Set.of(1, 2, 3, 5, 8, 13, 21, 34, 55, 89);
    private static final Set<Integer> SQUARE_CENTS = Set.of(1, 4, 9, 16, 25, 36, 49, 64, 81);

    /** Rules about the two decimal digits alone. */
    private static void addCents(CategoryList list) {
        list.add(DECIMALS, "wide-gap", "Wide gap", "The two decimal digits differ by 5 or more, like .19", "4,213.19",
                f -> Math.abs(f.tenths() - f.hundredthsDigit()) >= 5).explain(Why.decimals());
        list.add(DECIMALS, "odd-cents", "Odd cents", "Both decimal digits are odd, like .79", "4,213.79",
                f -> f.tenths() % 2 == 1 && f.hundredthsDigit() % 2 == 1).explain(Why.decimals());
        list.add(DECIMALS, "even-cents", "Even cents", "Both decimal digits are even, like .48", "4,213.48",
                f -> f.tenths() % 2 == 0 && f.hundredthsDigit() % 2 == 0).explain(Why.decimals());
        list.add(DECIMALS, "prime-cents", "Prime cents", "The decimals are prime: .02, .03, .05 ... .97", "4,213.97",
                f -> PRIME_CENTS.contains(f.dec())).explain(Why.decimals());
        list.add(DECIMALS, "triangular-cents", "Triangular cents", "The decimals are triangular: .01, .03, .06, .10 ... .91",
                "4,213.28", f -> TRIANGULAR_CENTS.contains(f.dec())).explain(Why.decimals());
        list.add(DECIMALS, "fibonacci-cents", "Fibonacci cents", "The decimals are Fibonacci: .01, .02, .03, .05, .08 ... .89",
                "4,213.89", f -> FIBONACCI_CENTS.contains(f.dec())).explain(Why.decimals());
        list.add(DECIMALS, "square-cents", "Square cents", "The decimals are a perfect square: .01, .04, .09 ... .81",
                "4,213.49", f -> SQUARE_CENTS.contains(f.dec())).explain(Why.decimals());
        list.add(DECIMALS, "ten-cents", "Ten cents", "The decimal digits add up to 10, like .37", "4,213.37",
                f -> f.tenths() + f.hundredthsDigit() == 10).explain(Why.decimals());
        list.add(DECIMALS, "constant-cents", "Constant cents", ".14 (pi), .71 (e), .41 (root 2) or .61 (golden ratio)",
                "4,213.14", f -> f.dec() == 14 || f.dec() == 71 || f.dec() == 41 || f.dec() == 61).explain(Why.decimals());
        list.add(DECIMALS, "squared-digit", "Squared digit", "The second decimal is the first one squared: .11, .24 or .39",
                "4,213.39", f -> f.tenths() > 0 && f.tenths() * f.tenths() == f.hundredthsDigit()).explain(Why.decimals().then(Why.say(f -> "The first decimal squared: " + f.tenths() + "² = " + f.tenths() * f.tenths() + ".")));
        list.add(DECIMALS, "thirds", "Thirds", "Ends in .33 or .67, like a third", "4,213.67",
                f -> f.dec() == 33 || f.dec() == 67).explain(Why.decimals());
        list.add(DECIMALS, "lucky-cents", "Lucky cents", "Ends in .77", "4,213.77", f -> f.dec() == 77).explain(Why.decimals());
        list.add(DECIMALS, "a-penny", "A penny", "Ends in .01", "4,213.01", f -> f.dec() == 1).explain(Why.decimals());
        list.add(DECIMALS, "cube-cents", "Cube cents", "The decimals are a perfect cube: .01, .08, .27 or .64", "4,213.27",
                f -> f.dec() == 1 || f.dec() == 8 || f.dec() == 27 || f.dec() == 64).explain(Why.decimals());
        list.add(DECIMALS, "nines-table", "Nines table", "The decimals are in the 9 times table: .09, .18, .27 ... .99",
                "4,213.63", f -> f.dec() > 0 && f.dec() % 9 == 0).explain(Why.decimals().then(Why.say(f ->
                        f.dec() > 0 && f.dec() % 9 == 0 ? f.dec() + " = 9 × " + f.dec() / 9 + "." : f.dec() + " isn't in the 9 times table (9 × " + f.dec() / 9 + " = " + f.dec() / 9 * 9
                                + ", 9 × " + (f.dec() / 9 + 1) + " = " + (f.dec() / 9 + 1) * 9 + ").")));
        list.add(DECIMALS, "sevenths", "Sevenths", "Ends in .14, .29, .43, .57, .71 or .86, like a seventh", "4,213.57",
                f -> SEVENTHS.contains(f.dec())).explain(Why.decimals());
        list.add(DECIMALS, "month-cents", "Month cents", "The decimals could be a month: .01 to .12", "4,213.09",
                f -> f.dec() >= 1 && f.dec() <= 12).explain(Why.decimals());
    }

    /** The decimals compared with the whole part. */
    private static void addCentsAndWholePart(CategoryList list) {
        list.add(DECIMALS, "fresh-cents", "Fresh cents", "Neither decimal digit appears in the whole part", "8,402.17",
                f -> !hasDigit(f.whole(), f.tenths()) && !hasDigit(f.whole(), f.hundredthsDigit())).explain(Why.wholeAndDecimals());
        list.add(DECIMALS, "hidden-change", "Hidden change", "The decimals also appear earlier in the whole part, like 4,712.47",
                "4,712.47", f -> {
                    String whole = Long.toString(f.whole());
                    return whole.length() >= 3
                            && whole.substring(0, whole.length() - 2).contains(String.format("%02d", f.dec()));
                }).explain(Why.wholeAndDecimals());
        list.add(DECIMALS, "checksum", "Checksum", "The decimals equal the whole part's digit sum: 4+1+9+0+1+4 = 19",
                "419,014.19", f -> f.whole() > 0 && f.dec() == NumberSets.digitSum(f.whole())).explain(Why.wholeAndDecimals().then(Why.say(f -> "The whole part's digits add up to " + NumberSets.digitSum(f.whole()) + ".")));
        list.add(DECIMALS, "echo-start", "Echo start", "The decimals are the first digit twice, like 3,215.33", "3,215.33",
                f -> f.whole() >= 10 && f.tenths() == f.first() && f.hundredthsDigit() == f.first()).explain(Why.firstAndDecimals().then(Why.say(f -> "The first digit is " + f.first() + ", so twice it would be ." + f.first() + f.first() + ".")));
        list.add(DECIMALS, "leader-squared", "Leader squared", "The decimals are the first digit squared: .01, .04, .09, .16 or .25, like 1,467,118.01",
                "1,467,118.01", f -> f.whole() >= 1 && f.first() <= 5 && f.dec() == f.first() * f.first())
                .explain(Why.firstAndDecimals().then(Why.say(f -> "The first digit is " + f.first() + ", and " + f.first() + "² = " + f.first() * f.first() + ", so the decimals would be ." + String.format("%02d", f.first() * f.first()) + ".")));
        list.add(DECIMALS, "one-cent-more", "One cent more", "The decimals are the whole part's last two digits plus 1",
                "4,537.38", f -> f.whole() >= 10 && f.dec() == f.whole() % 100 + 1).explain(Why.lastTwoAndDecimals().then(Why.say(f -> "The whole part's last two digits plus 1: " + f.whole() % 100 + " + 1 = " + (f.whole() % 100 + 1) + ".")));
        list.add(DECIMALS, "one-cent-less", "One cent less", "The decimals are the whole part's last two digits minus 1",
                "4,537.36", f -> f.whole() >= 10 && f.dec() == f.whole() % 100 - 1).explain(Why.lastTwoAndDecimals().then(Why.say(f -> "The whole part's last two digits minus 1: " + f.whole() % 100 + " − 1 = " + (f.whole() % 100 - 1) + ".")));
        list.add(DECIMALS, "change-due", "Change due", "The whole part's last two digits plus the decimals make 100",
                "4,563.37", f -> f.whole() >= 100 && f.dec() > 0 && f.whole() % 100 + f.dec() == 100).explain(Why.lastTwoAndDecimals().then(Why.say(f -> "The whole part's last two digits make " + f.whole() % 100 + ", and " + f.whole() % 100 + " + " + f.dec() + " = " + (f.whole() % 100 + f.dec()) + ".")));
        list.add(DECIMALS, "double-up", "Double up", "The decimals are double the whole part's last two digits",
                "1,234.68", f -> f.whole() >= 10 && f.dec() > 0 && f.dec() == 2 * (f.whole() % 100)).explain(Why.lastTwoAndDecimals().then(Why.say(f -> "Double the whole part's last two digits: 2 × " + f.whole() % 100 + " = " + 2 * (f.whole() % 100) + ".")));
        list.add(DECIMALS, "half-off", "Half off", "The decimals are half the whole part's last two digits", "1,286.43",
                f -> f.whole() >= 10 && f.whole() % 100 > 0 && f.whole() % 2 == 0 && f.dec() == f.whole() % 100 / 2).explain(Why.lastTwoAndDecimals().then(Why.say(f -> "Half the whole part's last two digits: " + f.whole() % 100 + " ÷ 2 = " + (f.whole() % 100) / 2 + (f.whole() % 2 == 1 ? ".5" : "") + ".")));
        list.add(DECIMALS, "matching-sums", "Matching sums", "The decimal digits add up to the same as the whole part's",
                "9,011.29", f -> f.whole() > 0 && f.tenths() + f.hundredthsDigit() == NumberSets.digitSum(f.whole())).explain(Why.wholeAndDecimals().then(Why.say(f -> "The whole part's digits add up to " + NumberSets.digitSum(f.whole()) + "; the decimal digits add up to " + (f.tenths() + f.hundredthsDigit()) + ".")));
        list.add(DECIMALS, "digit-product", "Digit product", "The decimals are the whole part's digits multiplied: 1·1·2·2·4·3 = 48",
                "112,243.48", f -> f.dec() > 0 && f.dec() == digitProduct(f.whole())).explain(Why.wholeAndDecimals().then(Why.say(f -> "The whole part's digits multiplied: " + String.join(" × ", Long.toString(f.whole()).split("")) + " = " + Long.toString(f.whole()).chars().mapToLong(c -> c - '0').reduce(1, (a, b) -> a * b) + ".")));
    }

    /** The decimals against the whole part's first digit. */
    private static void addCentsAndTheEnds(CategoryList list) {
        list.add(DECIMALS, "leader-sum", "Leader sum", "The decimal digits add up to the first digit, like 7,204.52", "7,204.52",
                f -> f.whole() >= 1 && f.tenths() + f.hundredthsDigit() == f.first())
                .explain(Why.firstAndDecimals().then(Why.say(f -> "The decimal digits add up to " + f.tenths() + " + "
                        + f.hundredthsDigit() + " = " + (f.tenths() + f.hundredthsDigit()) + ".")));
    }

    private static void addPrices(CategoryList list) {
        list.add(DECIMALS, "price-tag", "Price tag", "Ends in 9.99, like 19.99", "19.99",
                f -> f.whole() % 10 == 9 && f.dec() == 99).explain(Why.finish(3));
        list.add(DECIMALS, "premium-price", "Premium price", "Ends in 99.99, like 1,299.99", "1,299.99",
                f -> f.whole() % 100 == 99 && f.dec() == 99).explain(Why.finish(4));
        list.add(DECIMALS, "penny-over", "Penny over", "A round hundred plus one cent, like 4,500.01", "4,500.01",
                f -> f.whole() >= 100 && f.whole() % 100 == 0 && f.dec() == 1).explain(Why.wholeAndDecimals());
        list.add(DECIMALS, "constant-tail", "Constant tail", "Ends in 3.14 (pi), 2.71 (e), 1.41 (root 2) or 1.61 (golden ratio)",
                "52,083.14", f -> (f.whole() % 10 == 3 && f.dec() == 14) || (f.whole() % 10 == 2 && f.dec() == 71)
                        || (f.whole() % 10 == 1 && (f.dec() == 41 || f.dec() == 61))).explain(Why.finish(3));
    }

    private static final int[] DAYS_IN_MONTH = {0, 31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31};

    /** The whole part read as month then day: 815 → Aug 15, 1,225 → Dec 25. */
    private static boolean isDate(long whole) {
        long month = whole / 100;
        long day = whole % 100;
        return month >= 1 && month <= 12 && day >= 1 && day <= DAYS_IN_MONTH[(int) month];
    }

    /** The whole part's last two digits as a month, then the decimals as a day: 3,407.04 = July 4. */
    private static boolean isMonthThenDay(RollFacts f) {
        long month = f.whole() % 100;
        return f.whole() >= 1 && month >= 1 && month <= 12 && f.dec() >= 1 && f.dec() <= DAYS_IN_MONTH[(int) month];
    }

    private static final String[] MONTHS = {"", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"};

    /** Fixed patterns: 13:45:27 always counts, whatever time it is when you roll. */
    private static void addTimesAndDates(CategoryList list) {
        Set<Long> holidays = Set.of(101L, 214L, 314L, 317L, 704L, 1_031L, 1_225L, 1_231L);
        list.add(DECIMALS, "timestamp", "Timestamp", "Reads as a time hh:mm:ss, like 1,345.27 = 13:45:27", "1,345.27",
                f -> f.whole() / 100 < 24 && f.whole() % 100 < 60 && f.dec() < 60).explain(Why.wholeAndDecimals().then(Why.say(f -> String.format("Read as a time: %02d:%02d:%02d.", f.whole() / 100, f.whole() % 100, f.dec()))));
        list.add(DECIMALS, "calendar-date", "Calendar date", "The whole part is a real date, month then day: 815 = Aug 15",
                "815.22", f -> isDate(f.whole())).explain(Why.wholePart());
        list.add(DECIMALS, "time-machine", "Time machine", "The whole part is a year from 1900 to 2099", "2,026.18",
                f -> f.whole() >= 1_900 && f.whole() <= 2_099).explain(Why.wholePart());
        list.add(DECIMALS, "stopwatch", "Stopwatch", "Minutes and seconds, both under 60, like 42.17", "42.17",
                f -> f.whole() < 60 && f.dec() < 60).explain(Why.wholeAndDecimals());
        list.add(DECIMALS, "year-and-month", "Year and month", "A year from 1900 to 2099, then a month .01 to .12",
                "1,969.07", f -> f.whole() >= 1_900 && f.whole() <= 2_099 && f.dec() >= 1 && f.dec() <= 12).explain(Why.wholeAndDecimals());
        list.add(DECIMALS, "holiday", "Holiday",
                "New Year's, Valentine's, Pi Day, St. Patrick's, July 4th, Halloween, Christmas or New Year's Eve, like 314 = Mar 14",
                "314.15", f -> holidays.contains(f.whole())).explain(Why.wholePart());
        list.add(DECIMALS, "clock-time", "Clock time", "1 to 12 o'clock with valid minutes, like 12.45 = 12:45", "12.45",
                f -> f.whole() >= 1 && f.whole() <= 12 && f.dec() < 60).explain(Why.wholeAndDecimals());
        list.add(DECIMALS, "date-stamp", "Date stamp",
                "The whole part ends in a month and the decimals are a real day of it, like 3,407.04 = Jul 4", "3,407.04",
                DecimalCategories::isMonthThenDay).explain(Why.lastTwoAndDecimals().then(Why.say(f -> isMonthThenDay(f)
                        ? "Month " + f.whole() % 100 + ", day " + f.dec() + ": " + MONTHS[(int) (f.whole() % 100)] + " " + f.dec() + "."
                        : "That isn't a month then a real day of it.")));
        Set<Integer> holidayStamps = Set.of(101, 214, 704, 1_031, 1_225);
        list.add(DECIMALS, "holiday-stamp", "Holiday stamp",
                "Ends in 01.01, 02.14, 07.04, 10.31 or 12.25: New Year's, Valentine's, July 4th, Halloween or Christmas",
                "5,812.25", f -> f.whole() >= 1 && holidayStamps.contains((int) (f.whole() % 100) * 100 + f.dec()))
                .explain(Why.finish(4));
        list.add(DECIMALS, "leap-day", "Leap day", "229 = Feb 29, any decimals", "229.24", f -> f.whole() == 229).explain(Why.wholePart());
    }

    /** The whole part is worked out from the decimals: about 99 possible numbers each. */
    private static void addWholePartFromDecimals(CategoryList list) {
        list.add(DECIMALS, "make-a-hundred", "Make a hundred", "The whole part plus the decimals make 100: 63 + 37",
                "63.37", f -> f.dec() > 0 && f.whole() + f.dec() == 100).explain(Why.wholeAndDecimals().then(Why.say(f -> Why.n(f.whole()) + " + " + f.dec() + " = " + Why.n(f.whole() + f.dec()) + ".")));
        list.add(DECIMALS, "double-trouble", "Double trouble", "The whole part is twice the decimals: 84 = 2 × 42",
                "84.42", f -> f.dec() > 0 && f.whole() == 2L * f.dec()).explain(Why.wholeAndDecimals().then(Why.say(f -> "Twice the decimals: 2 × " + f.dec() + " = " + 2 * f.dec() + ".")));
        list.add(DECIMALS, "next-door", "Next door", "The whole part is one more than the decimals: 43.42", "43.42",
                f -> f.dec() > 0 && f.whole() == f.dec() + 1).explain(Why.wholeAndDecimals().then(Why.say(f -> "The decimals plus one: " + f.dec() + " + 1 = " + (f.dec() + 1) + ".")));
        list.add(DECIMALS, "times-ten", "Times ten", "The whole part is ten times the decimals: 370 = 10 × 37",
                "370.37", f -> f.dec() > 0 && f.whole() == 10L * f.dec()).explain(Why.wholeAndDecimals().then(Why.say(f -> "Ten times the decimals: 10 × " + f.dec() + " = " + 10 * f.dec() + ".")));
        list.add(DECIMALS, "tiny-square", "Tiny square", "The decimals are the whole part squared: 7.49", "7.49",
                f -> f.whole() >= 1 && f.dec() == f.whole() * f.whole()).explain(Why.wholeAndDecimals().then(Why.say(f -> "The whole part squared: " + Why.n(f.whole()) + "² = " + Why.n(f.whole() * f.whole()) + ".")));
        list.add(DECIMALS, "tiny-cube", "Tiny cube", "The decimals are the whole part cubed: 4.64", "4.64",
                f -> f.whole() >= 1 && f.dec() == f.whole() * f.whole() * f.whole()).explain(Why.wholeAndDecimals().then(Why.say(f -> "The whole part cubed: " + Why.n(f.whole()) + "³ = " + Why.n(f.whole() * f.whole() * f.whole()) + ".")));
    }

    private static boolean hasDigit(long n, int digit) {
        do {
            if (n % 10 == digit) return true;
            n /= 10;
        } while (n > 0);
        return false;
    }

    /** The digits multiplied together: 112,243 → 48 (0 for 0). */
    private static long digitProduct(long n) {
        if (n == 0) return 0;
        long product = 1;
        for (; n > 0; n /= 10) product *= n % 10;
        return product;
    }

    /** base to the power exp, for small whole numbers (9⁹ still fits easily in a long). */
    private static long power(int base, int exp) {
        long result = 1;
        for (int i = 0; i < exp; i++) result *= base;
        return result;
    }

    private static int reverse2(long twoDigits) {
        return (int) ((twoDigits % 10) * 10 + twoDigits / 10);
    }

    // ---------------------------------------------------------------- even-step fillers (added 2026-12-19)

    private static void addEvenStepFillers(CategoryList list) {
        list.add(DECIMALS, "quarter-past", "Quarter past", "Ends in .25 or .75", "4,812.25", f -> f.dec() == 25 || f.dec() == 75).explain(Why.decimals());
        list.add(DECIMALS, "almost-whole", "Almost whole", "Ends in .97, .98 or .99", "1,206.98", f -> f.dec() >= 97).explain(Why.decimals());
        list.add(DECIMALS, "just-past", "Just past", "Ends in .01, .02 or .03", "730.02", f -> f.dec() >= 1 && f.dec() <= 3).explain(Why.decimals());
        list.add(DECIMALS, "seven-cents", "Seven cents", "Ends in .07, .70 or .77", "5,281.70",
                f -> f.dec() == 7 || f.dec() == 70 || f.dec() == 77).explain(Why.decimals());
        list.add(DECIMALS, "tip-jar", "Tip jar", "Ends in .15, .18 or .20, the usual tip percentages", "42.18",
                f -> f.dec() == 15 || f.dec() == 18 || f.dec() == 20).explain(Why.decimals());
        list.add(DECIMALS, "charm-price", "Charm price", "Ends in .49 or .95, like a shop price", "19.95",
                f -> f.dec() == 49 || f.dec() == 95).explain(Why.decimals());
        list.add(DECIMALS, "nickel-or-dime", "Nickel or dime", "Ends in .05 or .10", "3,400.05", f -> f.dec() == 5 || f.dec() == 10).explain(Why.decimals());
        list.add(DECIMALS, "golden-cents", "Golden cents", "Ends in .38 or .62, where the golden ratio splits a dollar", "6,180.38",
                f -> f.dec() == 38 || f.dec() == 62).explain(Why.decimals());
    }

    // ---------------------------------------------------------------- even-step fillers, batch 2 (added 2026-12-19)

    private static void addEvenStepFillersTwo(CategoryList list) {
        list.add(DECIMALS, "high-cents", "High cents", "Both decimals are 8 or 9: .88, .89, .98 or .99", "312.89",
                f -> f.tenths() >= 8 && f.hundredthsDigit() >= 8).explain(Why.decimals());
        list.add(DECIMALS, "answer-cents", "Answer cents", "Ends in .42", "1,970.42", f -> f.dec() == 42).explain(Why.decimals());
        list.add(DECIMALS, "unlucky-cents", "Unlucky cents", "Ends in .13", "613.13", f -> f.dec() == 13).explain(Why.decimals());
    }

    // ---------------------------------------------------------------- obvious gaps (added 2026-12-20)

    private static void addThemeGaps(CategoryList list) {
        list.add(DECIMALS, "point-bridge", "Point bridge", "The same digit on both sides of the decimal point, like 4,512.29",
                "4,512.29", f -> f.whole() % 10 == f.tenths()).explain(Why.besidePoint());
    }
}
