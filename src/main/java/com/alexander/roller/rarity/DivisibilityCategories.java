package com.alexander.roller.rarity;

import static com.alexander.roller.rarity.Theme.*;

/** Divisibility: what the digits, read as one number, divide by. */
final class DivisibilityCategories {

    private DivisibilityCategories() {}

    static void addTo(CategoryList list) {
        list.add(DIVISIBILITY, "even-steven", "Even Steven", "Ends in an even digit", "1,204.38", f -> f.last() % 2 == 0);
        list.add(DIVISIBILITY, "odd-one", "Odd one out", "Ends in an odd digit", "1,204.37", f -> f.last() % 2 == 1);
        list.add(DIVISIBILITY, "prime-finish", "Prime finish", "Ends in 2, 3, 5 or 7", "4,512.37",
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
            list.add(DIVISIBILITY, "divisible-by-" + n, (String) row[1],
                    "The digits, read as one number, divide evenly by " + n, (String) row[2],
                    f -> f.abs() % n == 0);
        }
        list.add(DIVISIBILITY, "prime-suspect", "Prime suspect", "The digits, read as one number, make a prime", "1,234.57",
                f -> NumberSets.isPrime(f.abs()));
        list.add(DIVISIBILITY, "hidden-square", "Hidden square", "The digits, read as one number, make a perfect square", "15.21",
                f -> NumberSets.isPerfectPower(f.abs(), 2));
        list.add(DIVISIBILITY, "hidden-cube", "Hidden cube", "The digits, read as one number, make a perfect cube", "17.28",
                f -> NumberSets.isPerfectPower(f.abs(), 3));
        list.add(DIVISIBILITY, "hidden-power-of-two", "Hidden power of two",
                "The digits, read as one number, make a power of 2", "655.36",
                f -> f.abs() > 0 && Long.bitCount(f.abs()) == 1);
    }
}
