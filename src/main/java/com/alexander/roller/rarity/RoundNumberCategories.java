package com.alexander.roller.rarity;

import static com.alexander.roller.rarity.Theme.*;

/** Round numbers: whole numbers that are multiples of 10, 100, 1,000 ... */
final class RoundNumberCategories {

    private RoundNumberCategories() {}

    static void addTo(CategoryList list) {
        Object[][] rounds = {
                {5, "round-five", "Round five", "6,385.00"},
                {10, "round-ten", "Round ten", "4,870.00"},
                {25, "round-twenty-five", "Round twenty-five", "680,825.00"},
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
                    f -> f.isWhole() && f.whole() % m == 0).explain(Why.divides(Why.Source.WHOLE_NUMBER, m));
        }
        list.add(ROUND_NUMBERS, "whole-repdigit", "Whole repdigit", "A whole number with every digit the same, like 7,777.00",
                "7,777.00", f -> f.isWhole() && f.whole() > 0 && NumberSets.isPalindrome(f.whole())
                        && Long.toString(f.whole()).chars().distinct().count() == 1).explain(Why.intro(Why.Source.WHOLE_NUMBER));
        list.add(ROUND_NUMBERS, "whole-sevens", "Whole sevens", "7, 77, 777 ... up to 777,777, as a whole number", "77,777.00",
                f -> f.isWhole() && f.whole() > 0 && Long.toString(f.whole()).chars().allMatch(c -> c == '7')).explain(Why.intro(Why.Source.WHOLE_NUMBER));

        addNearMisses(list);
        addOtherCountingSystems(list);
        addRoundWithATwist(list);
        addTierFillers(list);
        addSimilarIdeas(list);
        addEvenStepFillers(list);
        addEvenStepFillersTwo(list);
        addEvenStepFillersThree(list);
        addEvenStepFillersFour(list);
        addThemeGaps(list);
    }

    // ---------------------------------------------------------------- batch 6 (added 2026-12-18)

    /** Within 1.00 of a positive multiple of {@code step}, but not exactly on it. */
    private static boolean closeTo(RollFacts f, long step) {
        long unit = step * 100; // in hundredths
        long nearest = Math.round((double) f.abs() / unit) * unit;
        return nearest > 0 && f.abs() != nearest && Math.abs(f.abs() - nearest) <= 100;
    }

    private static void addNearMisses(CategoryList list) {
        list.add(ROUND_NUMBERS, "close-to-a-grand", "Close to a grand", "Within 1.00 of a round thousand, but not on it",
                "493,999.28", f -> closeTo(f, 1_000)).explain(Why.nearestMultiple(1_000));
        list.add(ROUND_NUMBERS, "close-to-ten-grand", "Close to ten grand", "Within 1.00 of a round ten thousand, but not on it",
                "80,000.94", f -> closeTo(f, 10_000)).explain(Why.nearestMultiple(10_000));
        list.add(ROUND_NUMBERS, "close-to-a-hundred-grand", "Close to a hundred grand",
                "Within 1.00 of a round hundred thousand, but not on it", "499,999.60", f -> closeTo(f, 100_000)).explain(Why.nearestMultiple(100_000));
    }

    /** A whole number that is a positive multiple of m. */
    private static boolean wholeMultiple(RollFacts f, long m) {
        return f.isWhole() && f.whole() > 0 && f.whole() % m == 0;
    }

    private static void addOtherCountingSystems(CategoryList list) {
        list.add(ROUND_NUMBERS, "round-gross", "Round gross", "A whole multiple of 144, a dozen dozen", "37,872.00",
                f -> wholeMultiple(f, 144)).explain(Why.divides(Why.Source.WHOLE_NUMBER, 144));
        list.add(ROUND_NUMBERS, "round-in-hex", "Round in hex", "A whole multiple of 256: it ends in 00 in hexadecimal",
                "76,800.00", f -> wholeMultiple(f, 256)).explain(Why.divides(Why.Source.WHOLE_NUMBER, 256));
        list.add(ROUND_NUMBERS, "great-gross", "Great gross", "A whole multiple of 1,728 (12 × 12 × 12)", "145,152.00",
                f -> wholeMultiple(f, 1_728)).explain(Why.divides(Why.Source.WHOLE_NUMBER, 1_728));
        list.add(ROUND_NUMBERS, "dozenal-dream", "Dozenal dream", "A whole multiple of 20,736: it ends in 0000 in base 12",
                "352,512.00", f -> wholeMultiple(f, 20_736)).explain(Why.divides(Why.Source.WHOLE_NUMBER, 20_736));
        java.util.Set<Long> romanLetters = java.util.Set.of(1L, 5L, 10L, 50L, 100L, 500L, 1_000L);
        list.add(ROUND_NUMBERS, "roman-letter", "Roman letter", "A single Roman numeral: I, V, X, L, C, D or M", "500.00",
                f -> f.isWhole() && romanLetters.contains(f.whole())).explain(Why.intro(Why.Source.WHOLE_NUMBER));
    }

    private static void addRoundWithATwist(CategoryList list) {
        list.add(ROUND_NUMBERS, "round-with-change", "Round with change",
                "The whole part is one digit then zeros, plus some change, like 6,000.38", "6,000.38", f -> {
                    long w = f.whole();
                    if (w < 10 || f.dec() == 0) return false;
                    while (w % 10 == 0) w /= 10;
                    return w < 10;
                }).explain(Why.wholePart());
        java.util.Set<Long> shares = new java.util.HashSet<>();
        for (long people = 2; people <= 100; people++) shares.add(Math.round(100_000_000.0 / people)); // hundredths
        list.add(ROUND_NUMBERS, "fair-share", "Fair share", "A million split evenly between 2 to 100 people, to the cent",
                "142,857.14", f -> shares.contains(f.abs())).explain(Why.say(f -> { long people = Math.max(1, Math.round(100_000_000.0 / Math.max(1, f.abs()))); return "1,000,000 split between " + people + " people is " + Why.cents(Math.round(100_000_000.0 / people)) + " each, to the cent."; }));
    }

    // ---------------------------------------------------------------- tier fillers (added 2026-12-19)

    private static void addTierFillers(CategoryList list) {
        java.util.Set<Long> notes = java.util.Set.of(1L, 2L, 5L, 10L, 20L, 50L, 100L);
        list.add(ROUND_NUMBERS, "banknote", "Banknote", "The whole part is a banknote: 1, 2, 5, 10, 20, 50 or 100",
                "20.45", f -> notes.contains(f.whole())).explain(Why.wholePart());
    }

    // ---------------------------------------------------------------- similar ideas (added 2026-12-19)

    private static void addSimilarIdeas(CategoryList list) {
        list.add(ROUND_NUMBERS, "rough-estimate", "Rough estimate", "Only two or three digits before the zeros, 1,000 or more: 36,800.00 or 120,000.00",
                "36,800.00", f -> {
                    if (f.abs() < 100_000) return false;
                    String s = f.digits().replaceAll("0+$", "");
                    return s.length() == 2 || s.length() == 3;
                }).explain(Why.intro(Why.Source.ALL_DIGITS).then(Why.say(f -> "Without the zeros at the end, the digits are " + (f.digits().replaceAll("0+$", "").isEmpty() ? "nothing" : f.digits().replaceAll("0+$", "")) + ".")));
    }

    // ---------------------------------------------------------------- even-step fillers (added 2026-12-19)

    private static void addEvenStepFillers(CategoryList list) {
        list.add(ROUND_NUMBERS, "fifty-mark", "Fifty mark", "The whole part is a multiple of 50, any decimals", "12,350.71",
                f -> f.whole() % 50 == 0).explain(Why.divides(Why.Source.WHOLE_PART, 50));
    }

    // ---------------------------------------------------------------- even-step fillers, batch 2 (added 2026-12-19)

    private static void addEvenStepFillersTwo(CategoryList list) {
        Object[][] marks = {
                {20, "score-mark", "Score mark", "The whole part is a multiple of 20 (a score), any decimals", "1,940.33"},
                {25, "quarter-mark", "Quarter mark", "The whole part is a multiple of 25, any decimals", "4,175.62"},
                {100, "hundred-mark", "Hundred mark", "The whole part is a multiple of 100, any decimals", "8,300.41"},
                {500, "five-hundred-mark", "Five hundred mark", "The whole part is a multiple of 500, any decimals", "3,500.19"},
                {1000, "thousand-mark", "Thousand mark", "The whole part is a multiple of 1,000, any decimals", "27,000.64"},
        };
        for (Object[] row : marks) {
            int n = (int) row[0];
            list.add(ROUND_NUMBERS, (String) row[1], (String) row[2], (String) row[3], (String) row[4], f -> f.whole() % n == 0)
                    .explain(Why.divides(Why.Source.WHOLE_PART, n));
        }
    }

    // ---------------------------------------------------------------- even-step fillers, batch 3 (added 2026-12-19)

    private static void addEvenStepFillersThree(CategoryList list) {
        Object[][] marks = {
                {12, "dozen-mark", "Dozen mark", "The whole part is a multiple of 12 (12 or more), any decimals", "1,440.75"},
                {360, "turns-mark", "Turns mark", "The whole part is a multiple of 360 (full turns, 360 or more), any decimals", "720.15"},
                {365, "years-mark", "Years mark", "The whole part is a multiple of 365 (whole years in days, 365 or more), any decimals", "730.50"},
        };
        for (Object[] row : marks) {
            int n = (int) row[0];
            // 0 is a multiple of everything, so 0.xx doesn't count, as with Ten mark.
            list.add(ROUND_NUMBERS, (String) row[1], (String) row[2], (String) row[3], (String) row[4], f -> f.whole() >= n && f.whole() % n == 0)
                    .explain(Why.divides(Why.Source.WHOLE_PART, n));
        }
        Object[][] wholes = {
                {7, "whole-weeks", "Whole weeks", "A whole number that is a multiple of 7", "4,914.00"},
                {9, "whole-nines", "Whole nines", "A whole number that is a multiple of 9", "8,118.00"},
                {60, "whole-hours", "Whole hours", "A whole number that is a multiple of 60", "1,440.00"},
                {360, "full-turns", "Full turns", "A whole number that is a multiple of 360", "1,080.00"},
                {365, "whole-years", "Whole years", "A whole number that is a multiple of 365", "1,095.00"},
        };
        for (Object[] row : wholes) {
            int n = (int) row[0];
            list.add(ROUND_NUMBERS, (String) row[1], (String) row[2], (String) row[3], (String) row[4], f -> f.isWhole() && f.whole() % n == 0)
                    .explain(Why.divides(Why.Source.WHOLE_NUMBER, n));
        }
    }

    // ---------------------------------------------------------------- even-step fillers, batch 4 (added 2026-12-19)

    private static void addEvenStepFillersFour(CategoryList list) {
        Object[][] marks = {
                {400, "four-hundred-mark", "Four hundred mark", "The whole part is a multiple of 400, any decimals", "1,200.30"},
                {3600, "hour-mark", "Hour mark", "The whole part is a multiple of 3,600 (seconds in an hour), any decimals", "7,200.80"},
                {5280, "mile-mark", "Mile mark", "The whole part is a multiple of 5,280 (feet in a mile), any decimals", "10,560.25"},
        };
        for (Object[] row : marks) {
            int n = (int) row[0];
            list.add(ROUND_NUMBERS, (String) row[1], (String) row[2], (String) row[3], (String) row[4], f -> f.whole() % n == 0)
                    .explain(Why.divides(Why.Source.WHOLE_PART, n));
        }
    }

    // ---------------------------------------------------------------- obvious gaps (added 2026-12-20)

    private static void addThemeGaps(CategoryList list) {
        list.add(ROUND_NUMBERS, "ten-mark", "Ten mark", "The whole part ends in 0 (10 or more), any decimals", "4,180.37",
                f -> f.whole() >= 10 && f.whole() % 10 == 0).explain(Why.wholeEnding(1));
        list.add(ROUND_NUMBERS, "ten-thousand-mark", "Ten-thousand mark",
                "The whole part is a multiple of 10,000, any decimals", "340,000.57",
                f -> f.whole() >= 10_000 && f.whole() % 10_000 == 0).explain(Why.divides(Why.Source.WHOLE_PART, 10_000));
    }
}
