package com.alexander.roller.rarity;

import static com.alexander.roller.rarity.Theme.*;

/** Digit mix: which digits appear, how many of them, and what they add up to. */
final class DigitMixCategories {

    private DigitMixCategories() {}

    static void addTo(CategoryList list) {
        list.add(DIGIT_MIX, "lucky-seven", "Lucky seven", "Has at least one 7", "40,712.53", f -> f.count(7) >= 1);
        list.add(DIGIT_MIX, "double-lucky", "Double lucky", "At least two 7s", "47,712.53", f -> f.count(7) >= 2);
        list.add(DIGIT_MIX, "triple-lucky", "Triple lucky", "At least three 7s", "77,012.73", f -> f.count(7) >= 3);
        list.add(DIGIT_MIX, "lucky-streak", "Lucky streak", "At least four 7s", "71,707.27", f -> f.count(7) >= 4);
        list.add(DIGIT_MIX, "jackpot", "Jackpot", "At least five 7s", "777,017.73", f -> f.count(7) >= 5);
        list.add(DIGIT_MIX, "super-jackpot", "Super jackpot", "At least six 7s", "777,077.71", f -> f.count(7) >= 6);
        list.add(DIGIT_MIX, "mega-jackpot", "Mega jackpot", "At least seven 7s", "777,777.72", f -> f.count(7) >= 7);
        list.add(DIGIT_MIX, "zero-inside", "Zero inside", "Has at least one 0", "31,082.45", f -> f.count(0) >= 1);
        list.add(DIGIT_MIX, "zero-free", "Zero-free", "No 0 anywhere", "31,482.45", f -> f.count(0) == 0);
        list.add(DIGIT_MIX, "triple-zero", "Triple zero", "At least three 0s", "30,082.05", f -> f.count(0) >= 3);
        list.add(DIGIT_MIX, "zero-hero", "Zero hero", "At least five 0s", "-200,100.08", f -> f.count(0) >= 5);
        list.add(DIGIT_MIX, "ghost-town", "Ghost town", "At least six 0s", "300,010.00", f -> f.count(0) >= 6);

        list.add(DIGIT_MIX, "heavyweight", "Heavyweight", "Digits add up to 45 or more", "698,457.93", f -> f.sum() >= 45);
        list.add(DIGIT_MIX, "super-heavyweight", "Super heavyweight", "Digits add up to 52 or more", "998,467.95", f -> f.sum() >= 52);
        list.add(DIGIT_MIX, "titan", "Titan", "Digits add up to 61 or more", "989,689.79", f -> f.sum() >= 61);
        list.add(DIGIT_MIX, "colossus", "Colossus", "Digits add up to 63 or more", "998,869.97", f -> f.sum() >= 63);
        list.add(DIGIT_MIX, "behemoth", "Behemoth", "Digits add up to 67 or more", "999,899.98", f -> f.sum() >= 67);
        list.add(DIGIT_MIX, "maxed-out", "Maxed out", "Digits add up to 71 or more", "999,999.98", f -> f.sum() >= 71);
        list.add(DIGIT_MIX, "featherweight", "Featherweight", "Digits add up to 12 or less", "-300,240.12", f -> f.sum() <= 12);
        list.add(DIGIT_MIX, "paperweight", "Paperweight", "Digits add up to 8 or less", "200,100.31", f -> f.sum() <= 8);
        list.add(DIGIT_MIX, "weightless", "Weightless", "Digits add up to 4 or less", "100,200.01", f -> f.sum() <= 4);
        list.add(DIGIT_MIX, "lonely-one", "Lonely one", "A single 1 and nothing but 0s", "10,000.00", f -> f.sum() == 1);
        list.add(DIGIT_MIX, "lucky-sum", "Lucky sum", "Digits add up to exactly 7", "1,201.21", f -> f.sum() == 7);
        list.add(DIGIT_MIX, "unlucky-sum", "Unlucky thirteen", "Digits add up to exactly 13", "4,102.33", f -> f.sum() == 13);
        list.add(DIGIT_MIX, "deep-thought", "Deep thought", "Digits add up to exactly 42", "696,348.06", f -> f.sum() == 42);

        list.add(DIGIT_MIX, "all-even", "All even", "Every digit is even", "2,048.64", f -> f.allDigits(x -> x % 2 == 0));
        list.add(DIGIT_MIX, "all-odd", "All odd", "Every digit is odd", "3,571.97", f -> f.allDigits(x -> x % 2 == 1));
        list.add(DIGIT_MIX, "high-notes", "High notes", "Every digit is 6 to 9", "86,697.78", f -> f.allDigits(x -> x >= 6));
        list.add(DIGIT_MIX, "prime-parts", "Prime parts", "Every digit is 2, 3, 5 or 7", "52,737.25",
                f -> f.allDigits(x -> x == 2 || x == 3 || x == 5 || x == 7));
        list.add(DIGIT_MIX, "binary", "Binary", "Only 0s and 1s", "101,101.10", f -> f.allDigits(x -> x <= 1));
        list.add(DIGIT_MIX, "trinary", "Trinary", "Only 0s, 1s and 2s", "120,211.02", f -> f.allDigits(x -> x <= 2));
        list.add(DIGIT_MIX, "two-tone", "Two-tone", "Uses exactly two different digits", "1,211.21", f -> f.distinct() == 2);
        list.add(DIGIT_MIX, "three-tone", "Three-tone", "Uses exactly three different digits", "455,454.35", f -> f.distinct() == 3);

        list.add(DIGIT_MIX, "easy-as-123", "Easy as 1-2-3", "Has 123 in it", "41,239.05", f -> f.contains("123"));
        list.add(DIGIT_MIX, "answer-inside", "The answer inside", "Has 42 in it", "8,342.10", f -> f.contains("42"));
        list.add(DIGIT_MIX, "secret-agent", "Secret agent", "Has 007 in it", "51,007.38", f -> f.contains("007"));
        list.add(DIGIT_MIX, "bigger-slice", "Bigger slice of pi", "Has 31415 in it", "131,415.09", f -> f.contains("31415"));
        list.add(DIGIT_MIX, "slice-of-e", "Slice of e", "Has 2718 in it", "-27,183.65", f -> f.contains("2718"));
        list.add(DIGIT_MIX, "leet-inside", "Leet inside", "Has 1337 in it", "41,337.92", f -> f.contains("1337"));

        list.add(DIGIT_MIX, "sum-equals-product", "Sum equals product",
                "The digits add up to the same as they multiply to, like 1.23 (1 + 2 + 3 = 1 × 2 × 3)", "1.23",
                f -> f.sum() > 0 && f.sum() == digitProduct(f));
        addEvenStepFillers(list);
        addEvenStepFillersTwo(list);
        addEvenStepFillersThree(list);
        addEvenStepFillersFour(list);
    }

    /** All the digits multiplied together (any 0 makes it 0). */
    private static long digitProduct(RollFacts f) {
        long product = 1;
        for (int i = 0; i < f.len(); i++) product *= f.digit(i);
        return product;
    }

    // ---------------------------------------------------------------- even-step fillers (added 2026-12-19)

    private static void addEvenStepFillers(CategoryList list) {
        list.add(DIGIT_MIX, "three-cubed", "Three cubed", "Digits add up to exactly 27", "999.00", f -> f.sum() == 27);
        list.add(DIGIT_MIX, "three-sevens", "Three sevens", "Exactly three 7s", "70,717.25", f -> f.count(7) == 3);
        list.add(DIGIT_MIX, "barely-there", "Barely there", "Digits add up to exactly 2, like 10,000.10", "10,000.10", f -> f.sum() == 2);
        list.add(DIGIT_MIX, "almost-maxed", "Almost maxed", "Digits add up to 70 or more", "989,999.98", f -> f.sum() >= 70);
    }

    // ---------------------------------------------------------------- even-step fillers, batch 2 (added 2026-12-19)

    private static void addEvenStepFillersTwo(CategoryList list) {
        list.add(DIGIT_MIX, "one-two-three", "One, two, three", "Has a 1, a 2 and a 3 somewhere", "3,217.45",
                f -> f.count(1) > 0 && f.count(2) > 0 && f.count(3) > 0);
        list.add(DIGIT_MIX, "thirty", "Thirty", "Digits add up to exactly 30", "9,966.00", f -> f.sum() == 30);
        list.add(DIGIT_MIX, "odd-but-one", "Odd but one", "Six digits or more, all odd except one", "7,953.18",
                f -> f.len() >= 6 && f.len() - oddDigits(f) == 1);
        list.add(DIGIT_MIX, "four-alike", "Four alike", "At least four of the same digit anywhere", "5,152.55", f -> mostOfOneDigit(f) >= 4);
        list.add(DIGIT_MIX, "five-alike", "Five alike", "At least five of the same digit anywhere", "22,322.12", f -> mostOfOneDigit(f) >= 5);
        list.add(DIGIT_MIX, "three-zeros", "Three zeros", "Exactly three 0s", "40,201.07", f -> f.count(0) == 3);
        list.add(DIGIT_MIX, "scattered-triples", "Scattered triples", "Two different digits each appear at least three times, anywhere", "313,737.17",
                f -> {
                    int triples = 0;
                    for (int k = 0; k < 10; k++) if (f.count(k) >= 3) triples++;
                    return triples >= 2;
                });
    }

    private static int oddDigits(RollFacts f) {
        int odd = 0;
        for (int i = 0; i < f.len(); i++) if (f.digit(i) % 2 == 1) odd++;
        return odd;
    }

    /** How many times the most common digit appears. */
    private static int mostOfOneDigit(RollFacts f) {
        int most = 0;
        for (int k = 0; k < 10; k++) most = Math.max(most, f.count(k));
        return most;
    }

    // ---------------------------------------------------------------- even-step fillers, batch 3 (added 2026-12-19)

    private static void addEvenStepFillersThree(CategoryList list) {
        list.add(DIGIT_MIX, "even-sum", "Even sum", "The digits add up to an even number", "1,234.00", f -> f.sum() % 2 == 0);
        list.add(DIGIT_MIX, "round-sum", "Round sum", "The digits add up to a multiple of 10", "4,321.73", f -> f.sum() % 10 == 0);
        list.add(DIGIT_MIX, "three-pairs", "Three pairs", "Three different digits each appear exactly twice (or more pairs)", "112,233.45",
                f -> {
                    int pairs = 0;
                    for (int k = 0; k < 10; k++) if (f.count(k) == 2) pairs++;
                    return pairs >= 3;
                });
        list.add(DIGIT_MIX, "four-flavors", "Four flavors", "Exactly four different digits", "1,212.34", f -> differentDigits(f) == 4);
        list.add(DIGIT_MIX, "sudoku-row", "Sudoku row", "Eight digits, all different, and no 0s", "918,273.64",
                f -> f.len() == 8 && f.count(0) == 0 && differentDigits(f) == 8);
        list.add(DIGIT_MIX, "four-nines", "Four nines", "At least four 9s", "9,199.95", f -> f.count(9) >= 4);
        list.add(DIGIT_MIX, "four-zeros", "Four zeros", "Exactly four 0s", "100,200.31", f -> f.count(0) == 4);
        list.add(DIGIT_MIX, "fifty-five", "Fifty-five", "Digits add up to exactly 55", "99,997.93", f -> f.sum() == 55);
        list.add(DIGIT_MIX, "digit-sum-ten", "Perfect ten", "Digits add up to exactly 10", "2,035.00", f -> f.sum() == 10);
        list.add(DIGIT_MIX, "only-one-two-three", "Only 1, 2, 3", "Three digits or more, using only 1s, 2s and 3s", "3,212.13",
                f -> f.len() >= 3 && f.count(1) + f.count(2) + f.count(3) == f.len());
        list.add(DIGIT_MIX, "two-quads", "Two quads", "Two different digits each appear at least four times", "111,133.33",
                f -> {
                    int quads = 0;
                    for (int k = 0; k < 10; k++) if (f.count(k) >= 4) quads++;
                    return quads >= 2;
                });
    }

    private static int differentDigits(RollFacts f) {
        int different = 0;
        for (int k = 0; k < 10; k++) if (f.count(k) > 0) different++;
        return different;
    }

    // ---------------------------------------------------------------- even-step fillers, batch 4 (added 2026-12-19)

    private static void addEvenStepFillersFour(CategoryList list) {
        list.add(DIGIT_MIX, "digit-sum-eleven", "Sum of eleven", "Digits add up to exactly 11", "2,018.00", f -> f.sum() == 11);
        list.add(DIGIT_MIX, "digit-sum-fifteen", "Sum of fifteen", "Digits add up to exactly 15", "5,550.00", f -> f.sum() == 15);
        list.add(DIGIT_MIX, "digit-sum-sixty-two", "Sum of sixty-two", "Digits add up to exactly 62", "789,995.96", f -> f.sum() == 62);
    }
}
