package com.alexander.roller.rarity;

import static com.alexander.roller.rarity.Theme.*;

/** Digit mix: which digits appear, how many of them, and what they add up to. */
final class DigitMixCategories {

    private DigitMixCategories() {}

    static void addTo(CategoryList list) {
        list.add(DIGIT_MIX, "lucky-seven", "Lucky seven", "Has at least one 7", "40,712.53", f -> f.count(7) >= 1).explain(Why.count(7));
        list.add(DIGIT_MIX, "double-lucky", "Double lucky", "At least two 7s", "47,712.53", f -> f.count(7) >= 2).explain(Why.count(7));
        list.add(DIGIT_MIX, "triple-lucky", "Triple lucky", "At least three 7s", "77,012.73", f -> f.count(7) >= 3).explain(Why.count(7));
        list.add(DIGIT_MIX, "lucky-streak", "Lucky streak", "At least four 7s", "71,707.27", f -> f.count(7) >= 4).explain(Why.count(7));
        list.add(DIGIT_MIX, "jackpot", "Jackpot", "At least five 7s", "777,017.73", f -> f.count(7) >= 5).explain(Why.count(7));
        list.add(DIGIT_MIX, "super-jackpot", "Super jackpot", "At least six 7s", "777,077.71", f -> f.count(7) >= 6).explain(Why.count(7));
        list.add(DIGIT_MIX, "mega-jackpot", "Mega jackpot", "At least seven 7s", "777,777.72", f -> f.count(7) >= 7).explain(Why.count(7));
        list.add(DIGIT_MIX, "zero-inside", "Zero inside", "Has at least one 0", "31,082.45", f -> f.count(0) >= 1).explain(Why.count(0));
        list.add(DIGIT_MIX, "zero-free", "Zero-free", "No 0 anywhere", "31,482.45", f -> f.count(0) == 0).explain(Why.count(0));
        list.add(DIGIT_MIX, "triple-zero", "Triple zero", "At least three 0s", "30,082.05", f -> f.count(0) >= 3).explain(Why.count(0));
        // At least three of one digit, for every digit that 7 (Triple lucky) and 0 (Triple zero) don't cover.
        list.add(DIGIT_MIX, "ones-trio", "Ones trio", "At least three 1s", "1,501,861.58", f -> f.count(1) >= 3).explain(Why.count(1));
        list.add(DIGIT_MIX, "twos-trio", "Twos trio", "At least three 2s", "1,334,242.21", f -> f.count(2) >= 3).explain(Why.count(2));
        list.add(DIGIT_MIX, "threes-trio", "Threes trio", "At least three 3s", "1,236,133.97", f -> f.count(3) >= 3).explain(Why.count(3));
        list.add(DIGIT_MIX, "fours-trio", "Fours trio", "At least three 4s", "1,344,704.02", f -> f.count(4) >= 3).explain(Why.count(4));
        list.add(DIGIT_MIX, "fives-trio", "Fives trio", "At least three 5s", "1,520,957.56", f -> f.count(5) >= 3).explain(Why.count(5));
        list.add(DIGIT_MIX, "sixes-trio", "Sixes trio", "At least three 6s", "1,601,736.68", f -> f.count(6) >= 3).explain(Why.count(6));
        list.add(DIGIT_MIX, "eights-trio", "Eights trio", "At least three 8s", "1,801,458.80", f -> f.count(8) >= 3).explain(Why.count(8));
        list.add(DIGIT_MIX, "nines-trio", "Nines trio", "At least three 9s", "1,920,159.93", f -> f.count(9) >= 3).explain(Why.count(9));
        list.add(DIGIT_MIX, "zero-hero", "Zero hero", "At least five 0s", "-200,100.08", f -> f.count(0) >= 5).explain(Why.count(0));
        list.add(DIGIT_MIX, "ghost-town", "Ghost town", "At least six 0s", "300,010.00", f -> f.count(0) >= 6).explain(Why.count(0));

        list.add(DIGIT_MIX, "heavyweight", "Heavyweight", "Digits add up to 45 or more", "698,457.93", f -> f.sum() >= 45).explain(Why.digitSum());
        list.add(DIGIT_MIX, "super-heavyweight", "Super heavyweight", "Digits add up to 52 or more", "998,467.95", f -> f.sum() >= 52).explain(Why.digitSum());
        list.add(DIGIT_MIX, "titan", "Titan", "Digits add up to 61 or more", "989,689.79", f -> f.sum() >= 61).explain(Why.digitSum());
        list.add(DIGIT_MIX, "colossus", "Colossus", "Digits add up to 63 or more", "998,869.97", f -> f.sum() >= 63).explain(Why.digitSum());
        list.add(DIGIT_MIX, "behemoth", "Behemoth", "Digits add up to 67 or more", "999,899.98", f -> f.sum() >= 67).explain(Why.digitSum());
        list.add(DIGIT_MIX, "maxed-out", "Maxed out", "Digits add up to 71 or more", "999,999.98", f -> f.sum() >= 71).explain(Why.digitSum());
        list.add(DIGIT_MIX, "featherweight", "Featherweight", "Digits add up to 12 or less", "-300,240.12", f -> f.sum() <= 12).explain(Why.digitSum());
        list.add(DIGIT_MIX, "paperweight", "Paperweight", "Digits add up to 8 or less", "200,100.31", f -> f.sum() <= 8).explain(Why.digitSum());
        list.add(DIGIT_MIX, "weightless", "Weightless", "Digits add up to 4 or less", "100,200.01", f -> f.sum() <= 4).explain(Why.digitSum());
        list.add(DIGIT_MIX, "lonely-one", "Lonely one", "A single 1 and nothing but 0s", "10,000.00", f -> f.sum() == 1).explain(Why.digitSum());
        list.add(DIGIT_MIX, "lucky-sum", "Lucky sum", "Digits add up to exactly 7", "1,201.21", f -> f.sum() == 7).explain(Why.digitSum());
        list.add(DIGIT_MIX, "unlucky-sum", "Unlucky thirteen", "Digits add up to exactly 13", "4,102.33", f -> f.sum() == 13).explain(Why.digitSum());
        list.add(DIGIT_MIX, "deep-thought", "Deep thought", "Digits add up to exactly 42", "696,348.06", f -> f.sum() == 42).explain(Why.digitSum());

        list.add(DIGIT_MIX, "all-even", "All even", "Every digit is even", "2,048.64", f -> f.allDigits(x -> x % 2 == 0)).explain(Why.everyDigit("even", x -> x % 2 == 0));
        list.add(DIGIT_MIX, "all-odd", "All odd", "Every digit is odd", "3,571.97", f -> f.allDigits(x -> x % 2 == 1)).explain(Why.everyDigit("odd", x -> x % 2 == 1));
        list.add(DIGIT_MIX, "high-notes", "High notes", "Every digit is 6 to 9", "86,697.78", f -> f.allDigits(x -> x >= 6)).explain(Why.everyDigit("6 to 9", x -> x >= 6));
        list.add(DIGIT_MIX, "prime-parts", "Prime parts", "Every digit is 2, 3, 5 or 7", "52,737.25",
                f -> f.allDigits(x -> x == 2 || x == 3 || x == 5 || x == 7)).explain(Why.everyDigit("2, 3, 5 or 7", x -> x == 2 || x == 3 || x == 5 || x == 7));
        list.add(DIGIT_MIX, "fibonacci-parts", "Fibonacci parts", "Every digit is a Fibonacci number: 0, 1, 2, 3, 5 or 8",
                "1,128,502.13", f -> f.allDigits(x -> x <= 3 || x == 5 || x == 8))
                .explain(Why.everyDigit("0, 1, 2, 3, 5 or 8", x -> x <= 3 || x == 5 || x == 8));
        list.add(DIGIT_MIX, "binary", "Binary", "Only 0s and 1s", "101,101.10", f -> f.allDigits(x -> x <= 1)).explain(Why.everyDigit("a 0 or a 1", x -> x <= 1));
        list.add(DIGIT_MIX, "trinary", "Trinary", "Only 0s, 1s and 2s", "120,211.02", f -> f.allDigits(x -> x <= 2)).explain(Why.everyDigit("0, 1 or 2", x -> x <= 2));
        list.add(DIGIT_MIX, "two-tone", "Two-tone", "Uses exactly two different digits", "1,211.21", f -> f.distinct() == 2).explain(Why.tally(c -> c >= 1));
        list.add(DIGIT_MIX, "three-tone", "Three-tone", "Uses exactly three different digits", "455,454.35", f -> f.distinct() == 3).explain(Why.tally());

        list.add(DIGIT_MIX, "easy-as-123", "Easy as 1-2-3", "Has 123 in it", "41,239.05", f -> f.contains("123")).explain(Why.contains("123"));
        list.add(DIGIT_MIX, "answer-inside", "The answer inside", "Has 42 in it", "8,342.10", f -> f.contains("42")).explain(Why.contains("42"));
        list.add(DIGIT_MIX, "secret-agent", "Secret agent", "Has 007 in it", "51,007.38", f -> f.contains("007")).explain(Why.contains("007"));
        list.add(DIGIT_MIX, "bigger-slice", "Bigger slice of pi", "Has 31415 in it", "131,415.09", f -> f.contains("31415")).explain(Why.contains("31415"));
        list.add(DIGIT_MIX, "slice-of-e", "Slice of e", "Has 2718 in it", "-27,183.65", f -> f.contains("2718")).explain(Why.contains("2718"));
        list.add(DIGIT_MIX, "leet-inside", "Leet inside", "Has 1337 in it", "41,337.92", f -> f.contains("1337")).explain(Why.contains("1337"));

        list.add(DIGIT_MIX, "sum-equals-product", "Sum equals product",
                "The digits add up to the same as they multiply to, like 1.23 (1 + 2 + 3 = 1 × 2 × 3)", "1.23",
                f -> f.sum() > 0 && f.sum() == digitProduct(f)).explain(Why.sumAndProduct());
        addEvenStepFillers(list);
        addEvenStepFillersTwo(list);
        addEvenStepFillersThree(list);
        addEvenStepFillersFour(list);
        addExtremes(list);
        addMoreExtremes(list);
    }

    /** All the digits multiplied together (any 0 makes it 0). */
    private static long digitProduct(RollFacts f) {
        long product = 1;
        for (int i = 0; i < f.len(); i++) product *= f.digit(i);
        return product;
    }

    // ---------------------------------------------------------------- even-step fillers (added 2026-12-19)

    private static void addEvenStepFillers(CategoryList list) {
        list.add(DIGIT_MIX, "three-cubed", "Three cubed", "Digits add up to exactly 27", "999.00", f -> f.sum() == 27).explain(Why.digitSum());
        list.add(DIGIT_MIX, "three-sevens", "Three sevens", "Exactly three 7s", "70,717.25", f -> f.count(7) == 3).explain(Why.count(7));
        list.add(DIGIT_MIX, "barely-there", "Barely there", "Digits add up to exactly 2, like 10,000.10", "10,000.10", f -> f.sum() == 2).explain(Why.digitSum());
        list.add(DIGIT_MIX, "almost-maxed", "Almost maxed", "Digits add up to 70 or more", "989,999.98", f -> f.sum() >= 70).explain(Why.digitSum());
        // Overflow (73+) and Supernova (75+) were added for the ±5,000,000.00 range and removed when it
        // shrank to ±2,000,000.00 (the most a roll can reach is now 73, at 1,999,999.99 only).
        list.add(DIGIT_MIX, "ghost-city", "Ghost city", "At least seven 0s", "1,000,100.00", f -> f.count(0) >= 7).explain(Why.count(0));
    }

    // ---------------------------------------------------------------- even-step fillers, batch 2 (added 2026-12-19)

    private static void addEvenStepFillersTwo(CategoryList list) {
        list.add(DIGIT_MIX, "one-two-three", "One, two, three", "Has a 1, a 2 and a 3 somewhere", "3,217.45",
                f -> f.count(1) > 0 && f.count(2) > 0 && f.count(3) > 0).explain(Why.counts(1, 2, 3));
        list.add(DIGIT_MIX, "thirty", "Thirty", "Digits add up to exactly 30", "9,966.00", f -> f.sum() == 30).explain(Why.digitSum());
        list.add(DIGIT_MIX, "odd-but-one", "Odd but one", "Six digits or more, all odd except one", "7,953.18",
                f -> f.len() >= 6 && f.len() - oddDigits(f) == 1).explain(Why.parity());
        list.add(DIGIT_MIX, "four-alike", "Four alike", "At least four of the same digit anywhere", "5,152.55", f -> mostOfOneDigit(f) >= 4).explain(Why.tally(c -> c >= 4));
        list.add(DIGIT_MIX, "five-alike", "Five alike", "At least five of the same digit anywhere", "22,322.12", f -> mostOfOneDigit(f) >= 5).explain(Why.tally(c -> c >= 5));
        list.add(DIGIT_MIX, "three-zeros", "Three zeros", "Exactly three 0s", "40,201.07", f -> f.count(0) == 3).explain(Why.count(0));
        list.add(DIGIT_MIX, "scattered-triples", "Scattered triples", "Two different digits each appear at least three times, anywhere", "313,737.17",
                f -> {
                    int triples = 0;
                    for (int k = 0; k < 10; k++) if (f.count(k) >= 3) triples++;
                    return triples >= 2;
                }).explain(Why.tally(c -> c >= 3));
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
        list.add(DIGIT_MIX, "even-sum", "Even sum", "The digits add up to an even number", "1,234.00", f -> f.sum() % 2 == 0).explain(Why.digitSum());
        list.add(DIGIT_MIX, "round-sum", "Round sum", "The digits add up to a multiple of 10", "4,321.73", f -> f.sum() % 10 == 0).explain(Why.digitSum());
        list.add(DIGIT_MIX, "three-pairs", "Three pairs", "Three different digits each appear exactly twice (or more pairs)", "112,233.45",
                f -> {
                    int pairs = 0;
                    for (int k = 0; k < 10; k++) if (f.count(k) == 2) pairs++;
                    return pairs >= 3;
                }).explain(Why.tally(c -> c == 2));
        list.add(DIGIT_MIX, "four-flavors", "Four flavors", "Exactly four different digits", "1,212.34", f -> differentDigits(f) == 4).explain(Why.tally());
        list.add(DIGIT_MIX, "sudoku-row", "Sudoku row", "Eight or nine digits, all different, and no 0s", "918,273.64",
                f -> f.len() >= 8 && f.count(0) == 0 && differentDigits(f) == f.len()).explain(Why.sorted());
        list.add(DIGIT_MIX, "four-nines", "Four nines", "At least four 9s", "9,199.95", f -> f.count(9) >= 4).explain(Why.count(9));
        list.add(DIGIT_MIX, "four-zeros", "Four zeros", "Exactly four 0s", "100,200.31", f -> f.count(0) == 4).explain(Why.count(0));
        list.add(DIGIT_MIX, "fifty-five", "Fifty-five", "Digits add up to exactly 55", "99,997.93", f -> f.sum() == 55).explain(Why.digitSum());
        list.add(DIGIT_MIX, "prime-total", "Prime total", "The digits add up to a prime number", "1,203,400.12",
                f -> NumberSets.isPrime(f.sum())).explain(Why.digitSum().then(Why.say(f -> NumberSets.isPrime(f.sum())
                        ? f.sum() + " is prime." : f.sum() + " is not prime" + Why.notPrimeBecause(f.sum()) + ".")));
        list.add(DIGIT_MIX, "square-total", "Square total", "The digits add up to a perfect square, like 36 or 49", "1,687,363.20",
                f -> f.sum() > 0 && NumberSets.isSquare(f.sum())).explain(Why.digitSum().then(Why.say(f -> {
                    int r = (int) Math.round(Math.sqrt(f.sum()));
                    return r * r == f.sum() ? f.sum() + " = " + r + " × " + r + "." : f.sum() + " is between " + r * r + " and " + (r + 1) * (r + 1) + ", so not a square.";
                })));
        list.add(DIGIT_MIX, "digit-sum-ten", "Perfect ten", "Digits add up to exactly 10", "2,035.00", f -> f.sum() == 10).explain(Why.digitSum());
        list.add(DIGIT_MIX, "only-one-two-three", "Only 1, 2, 3", "Three digits or more, using only 1s, 2s and 3s", "3,212.13",
                f -> f.len() >= 3 && f.count(1) + f.count(2) + f.count(3) == f.len()).explain(Why.everyDigit("1, 2 or 3", x -> x >= 1 && x <= 3));
        list.add(DIGIT_MIX, "two-quads", "Two quads", "Two different digits each appear at least four times", "111,133.33",
                f -> {
                    int quads = 0;
                    for (int k = 0; k < 10; k++) if (f.count(k) >= 4) quads++;
                    return quads >= 2;
                }).explain(Why.tally(c -> c >= 4));
        list.add(DIGIT_MIX, "full-mansion", "Full mansion", "Only two different digits: five of one and four of the other, like 1,222,111.12",
                "1,222,111.12", f -> {
                    if (f.len() != 9 || f.distinct() != 2) return false;
                    for (int k = 0; k < 10; k++) if (f.count(k) == 5) return true;
                    return false;
                }).explain(Why.tally(c -> c >= 4));
    }

    private static int differentDigits(RollFacts f) {
        int different = 0;
        for (int k = 0; k < 10; k++) if (f.count(k) > 0) different++;
        return different;
    }

    // ---------------------------------------------------------------- even-step fillers, batch 4 (added 2026-12-19)

    private static void addEvenStepFillersFour(CategoryList list) {
        list.add(DIGIT_MIX, "digit-sum-eleven", "Sum of eleven", "Digits add up to exactly 11", "2,018.00", f -> f.sum() == 11).explain(Why.digitSum());
        list.add(DIGIT_MIX, "digit-sum-fifteen", "Sum of fifteen", "Digits add up to exactly 15", "5,550.00", f -> f.sum() == 15).explain(Why.digitSum());
        list.add(DIGIT_MIX, "digit-sum-sixty-two", "Sum of sixty-two", "Digits add up to exactly 62", "789,995.96", f -> f.sum() == 62).explain(Why.digitSum());
    }

    // ---------------------------------------------------------------- extremes (added 2026-12-31)
    // More extreme steps of ladders that stopped early: the trios (three of a digit) get
    // quartets and quintets (7s, 9s and 0s already had theirs), and the 7s and 0s get an eighth.

    private static void addExtremes(CategoryList list) {
        list.add(DIGIT_MIX, "ones-quartet", "Ones quartet", "At least four 1s", "1,101,213.45", f -> f.count(1) >= 4).explain(Why.count(1));
        list.add(DIGIT_MIX, "twos-quartet", "Twos quartet", "At least four 2s", "1,222,042.18", f -> f.count(2) >= 4).explain(Why.count(2));
        list.add(DIGIT_MIX, "threes-quartet", "Threes quartet", "At least four 3s", "1,333,043.97", f -> f.count(3) >= 4).explain(Why.count(3));
        list.add(DIGIT_MIX, "fours-quartet", "Fours quartet", "At least four 4s", "1,444,704.12", f -> f.count(4) >= 4).explain(Why.count(4));
        list.add(DIGIT_MIX, "fives-quartet", "Fives quartet", "At least four 5s", "1,555,095.32", f -> f.count(5) >= 4).explain(Why.count(5));
        list.add(DIGIT_MIX, "sixes-quartet", "Sixes quartet", "At least four 6s", "1,666,036.24", f -> f.count(6) >= 4).explain(Why.count(6));
        list.add(DIGIT_MIX, "eights-quartet", "Eights quartet", "At least four 8s", "1,888,058.31", f -> f.count(8) >= 4).explain(Why.count(8));
        list.add(DIGIT_MIX, "ones-quintet", "Ones quintet", "At least five 1s", "1,111,013.45", f -> f.count(1) >= 5).explain(Why.count(1));
        list.add(DIGIT_MIX, "twos-quintet", "Twos quintet", "At least five 2s", "1,222,242.18", f -> f.count(2) >= 5).explain(Why.count(2));
        list.add(DIGIT_MIX, "threes-quintet", "Threes quintet", "At least five 3s", "1,333,343.97", f -> f.count(3) >= 5).explain(Why.count(3));
        list.add(DIGIT_MIX, "fours-quintet", "Fours quintet", "At least five 4s", "1,444,474.12", f -> f.count(4) >= 5).explain(Why.count(4));
        list.add(DIGIT_MIX, "fives-quintet", "Fives quintet", "At least five 5s", "1,555,595.32", f -> f.count(5) >= 5).explain(Why.count(5));
        list.add(DIGIT_MIX, "sixes-quintet", "Sixes quintet", "At least five 6s", "1,666,676.24", f -> f.count(6) >= 5).explain(Why.count(6));
        list.add(DIGIT_MIX, "eights-quintet", "Eights quintet", "At least five 8s", "1,888,878.31", f -> f.count(8) >= 5).explain(Why.count(8));
        list.add(DIGIT_MIX, "nines-quintet", "Nines quintet", "At least five 9s", "1,999,909.31", f -> f.count(9) >= 5).explain(Why.count(9));
        list.add(DIGIT_MIX, "ultra-jackpot", "Ultra jackpot", "At least eight 7s", "1,777,777.77", f -> f.count(7) >= 8).explain(Why.count(7));
        list.add(DIGIT_MIX, "ghost-world", "Ghost world", "At least eight 0s", "1,000,000.00", f -> f.count(0) >= 8).explain(Why.count(0));
        list.add(DIGIT_MIX, "triple-triples", "Triple triples", "Three different digits each appear at least three times, anywhere", "1,213,231.23",
                f -> {
                    int triples = 0;
                    for (int k = 0; k < 10; k++) if (f.count(k) >= 3) triples++;
                    return triples >= 3;
                }).explain(Why.tally(c -> c >= 3));
        list.add(DIGIT_MIX, "top-shelf", "Top shelf", "Five digits or more, only 8s and 9s", "98,989.89",
                f -> f.len() >= 5 && f.allDigits(x -> x >= 8)).explain(Why.everyDigit("8 or 9", x -> x >= 8));
        list.add(DIGIT_MIX, "light-as-air", "Light as air", "Digits add up to 2 or less (but not 0.00)", "-200,000.00",
                f -> f.sum() >= 1 && f.sum() <= 2).explain(Why.digitSum());
    }

    // ---------------------------------------------------------------- more extremes (added 2027-01-01)
    // Sextets finish the trio-quartet-quintet ladders (7s and 0s already go to eight); Redline and
    // Full binary go one step past Maxed out and Binary.

    private static void addMoreExtremes(CategoryList list) {
        list.add(DIGIT_MIX, "ones-sextet", "Ones sextet", "At least six 1s", "1,111,011.15", f -> f.count(1) >= 6).explain(Why.count(1));
        list.add(DIGIT_MIX, "twos-sextet", "Twos sextet", "At least six 2s", "1,222,022.25", f -> f.count(2) >= 6).explain(Why.count(2));
        list.add(DIGIT_MIX, "threes-sextet", "Threes sextet", "At least six 3s", "1,333,033.35", f -> f.count(3) >= 6).explain(Why.count(3));
        list.add(DIGIT_MIX, "fours-sextet", "Fours sextet", "At least six 4s", "1,444,044.45", f -> f.count(4) >= 6).explain(Why.count(4));
        list.add(DIGIT_MIX, "fives-sextet", "Fives sextet", "At least six 5s", "1,555,055.55", f -> f.count(5) >= 6).explain(Why.count(5));
        list.add(DIGIT_MIX, "sixes-sextet", "Sixes sextet", "At least six 6s", "1,666,066.65", f -> f.count(6) >= 6).explain(Why.count(6));
        list.add(DIGIT_MIX, "eights-sextet", "Eights sextet", "At least six 8s", "1,888,088.85", f -> f.count(8) >= 6).explain(Why.count(8));
        list.add(DIGIT_MIX, "nines-sextet", "Nines sextet", "At least six 9s", "1,999,099.95", f -> f.count(9) >= 6).explain(Why.count(9));
        list.add(DIGIT_MIX, "redline", "Redline", "Digits add up to 72 or more (73 is the most possible)", "1,989,999.99",
                f -> f.sum() >= 72).explain(Why.digitSum());
        list.add(DIGIT_MIX, "full-binary", "Full binary", "Nine digits, only 0s and 1s, like 1,101,001.10", "1,101,001.10",
                f -> f.len() == 9 && f.allDigits(x -> x <= 1)).explain(Why.everyDigit("a 0 or a 1", x -> x <= 1));
    }
}
