package com.alexander.roller.rarity;

import static com.alexander.roller.rarity.Theme.*;

import java.util.BitSet;

/** Decimals: patterns in the two digits after the point, and how they relate to the whole part. */
final class DecimalCategories {

    private DecimalCategories() {}

    static void addTo(CategoryList list) {
        list.add(DECIMALS, "whole-number", "Whole number", "Ends in .00", "82,310.00", f -> f.dec() == 0);
        list.add(DECIMALS, "exactly-half", "Exactly half", "Ends in .50", "1,204.50", f -> f.dec() == 50);
        list.add(DECIMALS, "so-close", "So close", "Ends in .99", "63,001.99", f -> f.dec() == 99);
        list.add(DECIMALS, "quarters", "Quarters", "Ends in .00, .25, .50 or .75", "3,019.75", f -> f.dec() % 25 == 0);
        list.add(DECIMALS, "nickel-and-dime", "Nickel and dime", "Decimals are a multiple of .05", "12,345.65",
                f -> f.dec() % 5 == 0);
        list.add(DECIMALS, "dimes-only", "Dimes only", "Second decimal is 0, like .30", "88,201.30",
                f -> f.dec() % 10 == 0);
        list.add(DECIMALS, "twin-decimals", "Twin decimals", "Both decimals the same, like .44", "4,512.44",
                f -> f.tenths() == f.hundredthsDigit());
        list.add(DECIMALS, "loose-change", "Loose change", "Decimals below .10", "52,118.06", f -> f.dec() < 10);
        list.add(DECIMALS, "almost-there", "Almost there", "Decimals of .90 or more", "-31,500.94", f -> f.dec() >= 90);
        list.add(DECIMALS, "big-spender", "Big spender", "Decimals of .50 or more", "7,120.83", f -> f.dec() >= 50);
        list.add(DECIMALS, "bargain", "Bargain", "Decimals below .50", "7,120.18", f -> f.dec() < 50);
        list.add(DECIMALS, "rising-finish", "Rising finish", "Second decimal bigger than the first, like .38", "60,215.38",
                f -> f.tenths() < f.hundredthsDigit());
        list.add(DECIMALS, "falling-finish", "Falling finish", "Second decimal smaller than the first, like .83", "60,215.83",
                f -> f.tenths() > f.hundredthsDigit());
        list.add(DECIMALS, "step-up", "Step up", "Decimals count up by one, like .45", "9,031.45",
                f -> f.hundredthsDigit() == f.tenths() + 1);
        list.add(DECIMALS, "step-down", "Step down", "Decimals count down by one, like .54", "9,031.54",
                f -> f.hundredthsDigit() == f.tenths() - 1);
        list.add(DECIMALS, "decimal-echo", "Decimal echo", "Decimals repeat the whole part's last two digits", "4,512.12",
                f -> f.whole() >= 10 && f.dec() == f.whole() % 100);
        list.add(DECIMALS, "mirror-decimal", "Mirror decimal", "Decimals reverse the whole part's last two digits", "512.21",
                f -> f.whole() >= 10 && f.dec() == reverse2(f.whole() % 100));
        list.add(DECIMALS, "self-aware", "Self-aware", "Decimals equal the sum of all the digits", "4,050.17",
                f -> f.dec() == f.sum());
        list.add(DECIMALS, "self-made", "Self-made", "The whole part equals the sum of all the digits", "12.45",
                f -> f.whole() == f.sum());
        list.add(DECIMALS, "twin-halves", "Twin halves", "The whole part and the decimals are the same, like 37.37", "37.37",
                f -> f.whole() == f.dec());
        list.add(DECIMALS, "flip-side", "Flip side", "The decimals are the whole part reversed, like 37.73", "37.73",
                f -> f.whole() >= 10 && f.whole() <= 99 && f.dec() == reverse2(f.whole()));
        list.add(DECIMALS, "square-root", "Square root", "The whole part is the decimals squared, like 144.12", "144.12",
                f -> f.whole() == (long) f.dec() * f.dec());
        BitSet fib = NumberSets.recurrence(0, 1);
        list.add(DECIMALS, "fibonacci-pair", "Fibonacci pair", "Both the whole part and the decimals are Fibonacci numbers",
                "6,765.34", f -> fib.get((int) f.whole()) && fib.get(f.dec()));
        BitSet pow2 = NumberSets.powersOf(2);
        list.add(DECIMALS, "power-couple", "Power couple", "Both the whole part and the decimals are powers of 2",
                "65,536.16", f -> pow2.get((int) f.whole()) && pow2.get(f.dec()));
        list.add(DECIMALS, "cube-root", "Cube root", "The whole part is the decimals cubed, like 1,728.12 (12³)", "1,728.12",
                f -> f.whole() == (long) f.dec() * f.dec() * f.dec());
        list.add(DECIMALS, "times-table", "Times table", "The whole part is the two decimal digits multiplied, like 56.78 (7 × 8)",
                "56.78", f -> f.hundredthsDigit() > 0 && f.tenths() > 0
                        && f.whole() == (long) f.tenths() * f.hundredthsDigit());
        list.add(DECIMALS, "power-play", "Power play",
                "The whole part is the first decimal digit to the power of the second, like 81.34 (3⁴)", "81.34",
                f -> f.hundredthsDigit() > 0 && f.tenths() > 0 && f.whole() == power(f.tenths(), f.hundredthsDigit()));
        list.add(DECIMALS, "sum-squared", "Sum squared", "The whole part is the sum of all the digits, squared, like 324.18",
                "324.18", f -> f.whole() > 0 && f.whole() == (long) f.sum() * f.sum());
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
}
