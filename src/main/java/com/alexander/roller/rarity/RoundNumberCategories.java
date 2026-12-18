package com.alexander.roller.rarity;

import static com.alexander.roller.rarity.Theme.*;

/** Round numbers: whole numbers that are multiples of 10, 100, 1,000 ... */
final class RoundNumberCategories {

    private RoundNumberCategories() {}

    static void addTo(CategoryList list) {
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
            list.add(ROUND_NUMBERS, (String) row[1], (String) row[2],
                    String.format("A whole number that is a multiple of %,d", m), (String) row[3],
                    f -> f.isWhole() && f.whole() % m == 0);
        }
        list.add(ROUND_NUMBERS, "whole-repdigit", "Whole repdigit", "A whole number with every digit the same, like 7,777.00",
                "7,777.00", f -> f.isWhole() && f.whole() > 0 && NumberSets.isPalindrome(f.whole())
                        && Long.toString(f.whole()).chars().distinct().count() == 1);
        list.add(ROUND_NUMBERS, "whole-sevens", "Whole sevens", "7, 77, 777 ... up to 777,777, as a whole number", "77,777.00",
                f -> f.isWhole() && f.whole() > 0 && Long.toString(f.whole()).chars().allMatch(c -> c == '7'));
    }
}
