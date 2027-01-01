package com.alexander.roller.rarity;

import static com.alexander.roller.rarity.Theme.*;

import java.util.BitSet;

import com.alexander.roller.roll.Roll;

/** Math: whole numbers from famous number sets (primes, squares, Fibonacci ...). */
final class MathCategories {

    private MathCategories() {}

    static void addTo(CategoryList list) {
        BitSet primes = NumberSets.PRIMES;
        list.whole(MATH, "prime-time", "Prime time", "A whole number that is prime", "7,919.00", primes).explain(Why.factors(Why.Source.WHOLE_NUMBER));
        list.whole(MATH, "twin-prime", "Twin prime", "A prime with another prime 2 away", "-1,031.00",
                NumberSets.where(n -> primes.get((int) n) && ((n >= 2 && primes.get((int) n - 2))
                        || (n + 2 <= NumberSets.MAX_WHOLE && primes.get((int) n + 2))))).explain(Why.factors(Why.Source.WHOLE_NUMBER).then(Why.nearbyPrimes(Why.Source.WHOLE_NUMBER, 2)));
        list.whole(MATH, "palindromic-prime", "Palindromic prime", "A prime that reads the same both ways", "10,301.00",
                NumberSets.where(n -> primes.get((int) n) && NumberSets.isPalindrome(n))).explain(Why.factors(Why.Source.WHOLE_NUMBER).then(Why.mirrorWhole()));
        list.whole(MATH, "happy-number", "Happy number", "Squaring and adding its digits over and over reaches 1", "-1,000.00",
                NumberSets.where(NumberSets::isHappy));
        list.whole(MATH, "perfect-square", "Perfect square", "A whole number times itself", "1,024.00", NumberSets.kthPowers(2)).explain(Why.root(Why.Source.WHOLE_NUMBER, 2));
        list.whole(MATH, "perfect-cube", "Perfect cube", "A whole number cubed", "3,375.00", NumberSets.kthPowers(3)).explain(Why.root(Why.Source.WHOLE_NUMBER, 3));
        list.whole(MATH, "fourth-power", "Fourth power", "A whole number to the 4th power", "-20,736.00", NumberSets.kthPowers(4)).explain(Why.root(Why.Source.WHOLE_NUMBER, 4));
        list.whole(MATH, "fifth-power", "Fifth power", "A whole number to the 5th power", "248,832.00", NumberSets.kthPowers(5)).explain(Why.root(Why.Source.WHOLE_NUMBER, 5));
        list.whole(MATH, "sixth-power", "Sixth power", "A whole number to the 6th power", "46,656.00", NumberSets.kthPowers(6)).explain(Why.root(Why.Source.WHOLE_NUMBER, 6));
        list.whole(MATH, "seventh-power", "Seventh power", "A whole number to the 7th power", "78,125.00", NumberSets.kthPowers(7)).explain(Why.root(Why.Source.WHOLE_NUMBER, 7));
        list.whole(MATH, "eighth-power", "Eighth power", "A whole number to the 8th power", "390,625.00", NumberSets.kthPowers(8)).explain(Why.root(Why.Source.WHOLE_NUMBER, 8));
        list.whole(MATH, "ninth-power", "Ninth power", "A whole number to the 9th power", "262,144.00", NumberSets.kthPowers(9)).explain(Why.root(Why.Source.WHOLE_NUMBER, 9));
        list.whole(MATH, "tenth-power", "Tenth power", "A whole number to the 10th power", "59,049.00", NumberSets.kthPowers(10)).explain(Why.root(Why.Source.WHOLE_NUMBER, 10));
        list.whole(MATH, "triangular", "Triangular", "1 + 2 + 3 + ... up to some number", "5,050.00",
                NumberSets.sequence(n -> n * (n + 1) / 2));
        list.whole(MATH, "pyramid-stack", "Pyramid stack", "A tetrahedral number: balls stacked in a pyramid", "-1,140.00",
                NumberSets.sequence(n -> n * (n + 1) * (n + 2) / 6));
        list.whole(MATH, "pentagonal", "Pentagonal", "Dots that form a pentagon", "925.00",
                NumberSets.sequence(n -> n * (3 * n - 1) / 2));
        list.whole(MATH, "hexagonal", "Hexagonal", "Dots that form a hexagon", "-1,128.00",
                NumberSets.sequence(n -> n * (2 * n - 1)));
        list.whole(MATH, "square-triangular", "Square triangular", "Both a perfect square and triangular: 0, 1, 36, 1,225, 41,616",
                "1,225.00", NumberSets.of(0, 1, 36, 1_225, 41_616));
        list.whole(MATH, "fibonacci", "Fibonacci", "In the sequence 0, 1, 1, 2, 3, 5, 8, 13 ...", "6,765.00",
                NumberSets.recurrence(0, 1));
        list.whole(MATH, "lucas", "Lucas", "In the sequence 2, 1, 3, 4, 7, 11, 18 ...", "-5,778.00",
                NumberSets.recurrence(2, 1));
        list.whole(MATH, "pell", "Pell", "In the sequence 0, 1, 2, 5, 12, 29, 70 ...", "985.00",
                pell());
        list.whole(MATH, "catalan", "Catalan", "A Catalan number: 1, 2, 5, 14, 42, 132 ...", "4,862.00",
                NumberSets.of(1, 2, 5, 14, 42, 132, 429, 1_430, 4_862, 16_796, 58_786, 208_012, 742_900));
        list.whole(MATH, "factorial", "Factorial", "1 × 2 × 3 × ... up to some number, like 5,040", "5,040.00",
                NumberSets.of(1, 2, 6, 24, 120, 720, 5_040, 40_320, 362_880));
        list.whole(MATH, "power-of-two", "Power of two", "1, 2, 4, 8, 16 ... up to 524,288", "65,536.00", NumberSets.powersOf(2)).explain(Why.powerOf(Why.Source.WHOLE_NUMBER, 2));
        list.whole(MATH, "power-of-three", "Power of three", "1, 3, 9, 27 ... up to 531,441", "-59,049.00", NumberSets.powersOf(3)).explain(Why.powerOf(Why.Source.WHOLE_NUMBER, 3));
        list.whole(MATH, "power-of-five", "Power of five", "1, 5, 25, 125 ... up to 390,625", "3,125.00", NumberSets.powersOf(5)).explain(Why.powerOf(Why.Source.WHOLE_NUMBER, 5));
        list.whole(MATH, "power-of-seven", "Power of seven", "1, 7, 49, 343 ... up to 823,543", "-2,401.00", NumberSets.powersOf(7)).explain(Why.powerOf(Why.Source.WHOLE_NUMBER, 7));
        list.whole(MATH, "power-of-ten", "Power of ten", "1, 10, 100 ... up to 1,000,000", "100,000.00", NumberSets.powersOf(10)).explain(Why.powerOf(Why.Source.WHOLE_NUMBER, 10));
        list.whole(MATH, "perfect-number", "Perfect number", "Its smaller divisors add up to exactly itself: 6, 28, 496, 8,128",
                "496.00", NumberSets.of(6, 28, 496, 8_128)).explain(Why.divisorSum(Why.Source.WHOLE_NUMBER));
        list.whole(MATH, "fermat-prime", "Fermat prime", "3, 5, 17, 257 or 65,537", "-65,537.00",
                NumberSets.of(3, 5, 17, 257, 65_537));
        list.whole(MATH, "mersenne-prime", "Mersenne prime", "A prime one less than a power of 2: 3, 7, 31, 127 ...", "8,191.00",
                NumberSets.of(3, 7, 31, 127, 8_191, 131_071, 524_287));
        list.whole(MATH, "fibonacci-prime", "Fibonacci prime", "A Fibonacci number that is prime", "28,657.00",
                NumberSets.of(2, 3, 5, 13, 89, 233, 1_597, 28_657, 514_229));
        list.whole(MATH, "armstrong", "Armstrong number", "Equals its digits raised to the digit count: 153 = 1³ + 5³ + 3³",
                "153.00", NumberSets.where(NumberSets::isArmstrong));
        list.whole(MATH, "split-square", "Split square",
                "Square it, cut the result in two, and the parts add back up: 45² = 20|25, and 20 + 25 = 45",
                "45.00", NumberSets.where(NumberSets::isSplitSquare));
        list.whole(MATH, "taxicab", "Taxicab", "A sum of two cubes in two different ways, like 1,729", "4,104.00",
                NumberSets.taxicab());
        list.whole(MATH, "amicable", "Amicable", "Part of a pair whose divisors add up to each other, like 220 and 284",
                "284.00", NumberSets.amicable()).explain(Why.amicable(Why.Source.WHOLE_NUMBER));
        list.whole(MATH, "highly-composite", "Highly composite", "Has more divisors than any smaller number", "5,040.00",
                NumberSets.highlyComposite()).explain(Why.divisorCount(Why.Source.WHOLE_NUMBER));
        list.whole(MATH, "platonic", "Platonic", "Faces on a Platonic solid (dice): 4, 6, 8, 12 or 20", "20.00",
                NumberSets.of(4, 6, 8, 12, 20));
        list.whole(MATH, "month-length", "Month length", "Days in a month: 28, 29, 30 or 31", "31.00",
                NumberSets.of(28, 29, 30, 31));
        list.whole(MATH, "perfect-game", "Perfect game", "A perfect score: 147 (snooker), 180 (darts) or 300 (bowling)",
                "300.00", NumberSets.of(147, 180, 300));

        addPrimesAndFactors(list);
        addShapes(list);
        addSequences(list);
        addWholePart(list);
        addWholeAndDecimals(list);
        addHiddenNumbers(list);

        addMissedMath(list);
        addTierFillers(list);
        addObviousIdeas(list);
        addSimilarIdeas(list);
        addEvenStepFillers(list);
        addEvenStepFillersTwo(list);
        addEvenStepFillersThree(list);
        addEvenStepFillersFour(list);
        addThemeGaps(list);
    }

    // ---------------------------------------------------------------- missed ideas (added 2026-12-18)

    private static void addMissedMath(CategoryList list) {
        list.add(MATH, "near-square", "Near square", "The whole part is one away from a perfect square, like 8 or 10",
                "657,722.43", f -> {
                    long w = f.whole();
                    return w >= 2 && !NumberSets.isSquare(w) && (NumberSets.isSquare(w - 1) || NumberSets.isSquare(w + 1));
                }).explain(Why.root(Why.Source.WHOLE_PART, 2));
    }

    // ---------------------------------------------------------------- batch 2 (added 2026-12-18)

    private static boolean prime(long n) {
        return n >= 2 && n <= NumberSets.MAX_WHOLE && NumberSets.PRIMES.get((int) n);
    }

    private static void addPrimesAndFactors(CategoryList list) {
        list.whole(MATH, "six-apart", "Six apart", "A prime with another prime 6 away", "37.00",
                NumberSets.where(n -> prime(n) && (prime(n - 6) || prime(n + 6)))).explain(Why.factors(Why.Source.WHOLE_NUMBER).then(Why.nearbyPrimes(Why.Source.WHOLE_NUMBER, 6)));
        list.whole(MATH, "prime-cousins", "Prime cousins", "A prime with another prime 4 away", "43.00",
                NumberSets.where(n -> prime(n) && (prime(n - 4) || prime(n + 4)))).explain(Why.factors(Why.Source.WHOLE_NUMBER).then(Why.nearbyPrimes(Why.Source.WHOLE_NUMBER, 4)));
        list.whole(MATH, "sophie-germain", "Sophie Germain", "A prime p where 2p + 1 is also prime, like 89 (179)",
                "89.00", NumberSets.where(n -> prime(n) && NumberSets.isPrime(2 * n + 1))).explain(Why.factors(Why.Source.WHOLE_NUMBER).then(Why.doublePlusOne(Why.Source.WHOLE_NUMBER)));
        list.whole(MATH, "emirp", "Emirp", "A prime that is a different prime backwards, like 107 (701)", "107.00",
                NumberSets.where(n -> prime(n) && NumberSets.reverse(n) != n && prime(NumberSets.reverse(n)))).explain(Why.factors(Why.Source.WHOLE_NUMBER).then(Why.backwardsPrime(Why.Source.WHOLE_NUMBER)));
        list.whole(MATH, "lonely-prime", "Lonely prime", "A prime with no other prime within 25 either side",
                "577,427.00", NumberSets.where(n -> {
                    if (!prime(n)) return false;
                    for (int d = 1; d <= 25; d++) if (prime(n - d) || prime(n + d)) return false;
                    return true;
                })).explain(Why.factors(Why.Source.WHOLE_NUMBER).then(Why.nearestPrimes(Why.Source.WHOLE_NUMBER)));
        list.whole(MATH, "semiprime", "Semiprime", "Two primes multiplied, like 221 = 13 × 17", "221.00",
                NumberSets.where(n -> n >= 4 && NumberSets.primeFactorCount((int) n) == 2)).explain(Why.factors(Why.Source.WHOLE_NUMBER));
        list.whole(MATH, "three-way-split", "Three-way split", "Three different primes multiplied, like 1,001 = 7 × 11 × 13",
                "1,001.00", NumberSets.where(n -> n >= 30 && NumberSets.primeFactorCount((int) n) == 3
                        && NumberSets.isSquareFree((int) n))).explain(Why.factors(Why.Source.WHOLE_NUMBER));
        list.whole(MATH, "square-free", "Square-free", "No square (4, 9, 25 ...) divides it", "1,002.00",
                NumberSets.where(n -> NumberSets.isSquareFree((int) n))).explain(Why.factors(Why.Source.WHOLE_NUMBER));
        list.whole(MATH, "abundant", "Abundant", "Its smaller divisors add up to more than itself", "120.00",
                NumberSets.where(n -> n >= 1 && NumberSets.properDivisorSum((int) n) > n)).explain(Why.divisorSum(Why.Source.WHOLE_NUMBER));
        list.whole(MATH, "odd-abundance", "Odd abundance", "An odd number whose smaller divisors add up to more than itself",
                "945.00", NumberSets.where(n -> n % 2 == 1 && NumberSets.properDivisorSum((int) n) > n)).explain(Why.divisorSum(Why.Source.WHOLE_NUMBER));
        list.whole(MATH, "smith-number", "Smith number",
                "Its digits add up to the same as its prime factors' digits: 666 = 2 × 3 × 3 × 37", "666.00",
                NumberSets.where(n -> NumberSets.isSmith((int) n))).explain(Why.smith(Why.Source.WHOLE_NUMBER));
        list.whole(MATH, "humble", "Humble", "No prime factor bigger than 7", "1,575.00",
                NumberSets.where(n -> NumberSets.isSmooth((int) n, 7))).explain(Why.factors(Why.Source.WHOLE_NUMBER));
        list.whole(MATH, "powerful", "Powerful", "Every prime factor appears at least squared (but not a perfect square), like 108 = 2² × 3³",
                "108.00", NumberSets.where(n -> NumberSets.isPowerful((int) n) && !NumberSets.isSquare(n))).explain(Why.factors(Why.Source.WHOLE_NUMBER));
        list.whole(MATH, "prime-power", "Prime power", "A prime to the 2nd power or higher, like 13⁴", "28,561.00",
                NumberSets.where(n -> n >= 4 && NumberSets.isPrimePower((int) n))).explain(Why.factors(Why.Source.WHOLE_NUMBER));
    }

    private static void addShapes(CategoryList list) {
        list.whole(MATH, "rectangle-number", "Rectangle number", "A number times the next one: 70 × 71", "4,970.00",
                NumberSets.sequence(n -> n * (n + 1)));
        list.whole(MATH, "heptagonal", "Heptagonal", "Dots that form a 7-sided shape", "1,288.00",
                NumberSets.sequence(n -> n * (5 * n - 3) / 2));
        list.whole(MATH, "octagonal", "Octagonal", "Dots that form an 8-sided shape", "341.00",
                NumberSets.sequence(n -> n * (3 * n - 2)));
        list.whole(MATH, "star-number", "Star number", "Dots that form a 6-pointed star", "937.00",
                NumberSets.sequence(n -> 6 * n * (n + 1) + 1));
        list.whole(MATH, "centered-square", "Centered square", "Two neighboring squares added: 24² + 25²", "1,201.00",
                NumberSets.sequence(n -> n * n + (n + 1) * (n + 1)));
        list.whole(MATH, "centered-hexagonal", "Centered hexagonal", "Dots in hexagon rings around a center", "397.00",
                NumberSets.sequence(n -> 3 * n * (n + 1) + 1));
        list.whole(MATH, "cannonball-stack", "Cannonball stack", "1² + 2² + 3² + ... (balls in a square pyramid)",
                "4,900.00", NumberSets.sequence(n -> n * (n + 1) * (2 * n + 1) / 6));
        list.whole(MATH, "octahedral", "Octahedral", "Balls stacked in a double pyramid", "146.00",
                NumberSets.sequence(n -> n * (2 * n * n + 1) / 3));
        list.whole(MATH, "magic-constant", "Magic constant", "The row sum of a magic square: 15, 34, 65 ...", "34.00",
                NumberSets.sequence(n -> n * (n * n + 1) / 2));
    }

    private static void addSequences(CategoryList list) {
        list.whole(MATH, "polydivisible", "Polydivisible", "The first k digits divide evenly by k, for every k",
                "381,654.00", NumberSets.where(NumberSets::isPolydivisible));
        list.whole(MATH, "long-journey", "Long journey", "Collatz (halve if even, else × 3 + 1) takes 250+ steps to reach 1",
                "227,749.00", NumberSets.where(n -> NumberSets.collatzSteps(n) >= 250));
        list.whole(MATH, "epic-journey", "Epic journey", "Collatz takes 350+ steps to reach 1", "401,151.00",
                NumberSets.where(n -> NumberSets.collatzSteps(n) >= 350));
        list.whole(MATH, "odyssey", "Odyssey", "Collatz takes 440+ steps to reach 1", "837,799.00",
                NumberSets.where(n -> NumberSets.collatzSteps(n) >= 440));
        list.whole(MATH, "saga", "Saga", "Collatz takes 500+ steps to reach 1", "1,675,599.00",
                NumberSets.where(n -> NumberSets.collatzSteps(n) >= 500));
        list.whole(MATH, "padovan", "Padovan", "In the sequence 1, 1, 1, 2, 2, 3, 4, 5, 7, 9, 12 ...", "2,513.00",
                NumberSets.recurrence3(1, 1, 1, false));
        list.whole(MATH, "tribonacci", "Tribonacci", "Each number is the three before it added: 0, 1, 1, 2, 4, 7, 13 ...",
                "35,890.00", NumberSets.recurrence3(0, 1, 1, true));
        list.whole(MATH, "keith-number", "Keith number", "Its own digits start a sequence that hits it: 1, 9, 7, 17, 33, 57, 107, 197",
                "197.00", NumberSets.where(NumberSets::isKeith));
        BitSet leyland = new BitSet();
        for (long x = 2; x < 20; x++) {
            for (long y = x; y < 20; y++) {
                double v = Math.pow(x, y) + Math.pow(y, x);
                if (v <= NumberSets.MAX_WHOLE) leyland.set((int) v);
            }
        }
        list.whole(MATH, "leyland", "Leyland", "x to the y plus y to the x, like 2⁹ + 9² = 593", "593.00", leyland);
        list.whole(MATH, "palindromic-square", "Palindromic square", "A perfect square that reads the same both ways: 836²",
                "698,896.00", NumberSets.where(n -> n >= 1 && NumberSets.isSquare(n) && NumberSets.isPalindrome(n)));
        list.whole(MATH, "double-factorial", "Double factorial", "Every other number multiplied: 11 × 9 × 7 × 5 × 3 × 1",
                "10,395.00", NumberSets.of(1, 2, 3, 8, 15, 48, 105, 384, 945, 3_840, 10_395, 46_080, 135_135, 645_120));
        list.whole(MATH, "automorphic", "Automorphic", "Its square ends in itself: 76² = 5,776", "890,625.00",
                NumberSets.where(NumberSets::isAutomorphic));
        list.whole(MATH, "bell-number", "Bell number", "The number of ways to split a group into teams", "4,140.00",
                NumberSets.of(1, 2, 5, 15, 52, 203, 877, 4_140, 21_147, 115_975));
        list.whole(MATH, "primorial", "Primorial", "The first primes multiplied: 2 × 3 × 5 × 7 × 11 × 13", "30,030.00",
                NumberSets.of(1, 2, 6, 30, 210, 2_310, 30_030, 510_510));
        list.whole(MATH, "factorion", "Factorion", "Equals the sum of its digits' factorials: 4! + 0! + 5! + 8! + 5!",
                "40,585.00", NumberSets.where(NumberSets::isFactorion));
    }

    /** The whole part belongs to a set, with any decimals. */
    private static void addWholePart(CategoryList list) {
        BitSet cubes = NumberSets.kthPowers(3);
        BitSet fibonacci = NumberSets.recurrence(0, 1);
        list.add(MATH, "prime-real-estate", "Prime real estate", "The whole part is prime, any decimals", "7,919.42",
                f -> prime(f.whole())).explain(Why.factors(Why.Source.WHOLE_PART));
        list.add(MATH, "harshad", "Harshad", "The whole part divides evenly by its own digit sum, like 1,729 ÷ 19",
                "1,729.14", f -> f.whole() >= 1 && f.whole() % NumberSets.digitSum(f.whole()) == 0).explain(Why.byDigitSum(Why.Source.WHOLE_PART));
        list.add(MATH, "triangle-zone", "Triangle zone", "The whole part is triangular, any decimals", "5,050.31",
                f -> NumberSets.isTriangular(f.whole())).explain(Why.inSet(Why.Source.WHOLE_PART, (java.util.function.LongPredicate) NumberSets::isTriangular));
        list.add(MATH, "square-footage", "Square footage", "The whole part is a perfect square, any decimals", "1,024.75",
                f -> NumberSets.isSquare(f.whole())).explain(Why.root(Why.Source.WHOLE_PART, 2));
        list.add(MATH, "cube-farm", "Cube farm", "The whole part is a perfect cube, any decimals", "4,913.65",
                f -> cubes.get((int) f.whole())).explain(Why.root(Why.Source.WHOLE_PART, 3));
        list.add(MATH, "fibonacci-floor", "Fibonacci floor", "The whole part is a Fibonacci number, any decimals",
                "377.91", f -> fibonacci.get((int) f.whole())).explain(Why.inSet(Why.Source.WHOLE_PART, fibonacci));
    }

    /** Rules that link the whole part and the decimals. */
    private static void addWholeAndDecimals(CategoryList list) {
        long[] firstPrimes = new long[100];
        for (int n = 2, k = 1; k < 100; n++) if (NumberSets.PRIMES.get(n)) firstPrimes[k++] = n;

        list.add(MATH, "strangers", "Strangers", "The whole part and the decimals share no factor except 1",
                "884,539.57", f -> f.dec() >= 1 && NumberSets.gcd(f.whole(), f.dec()) == 1).explain(Why.wholeAndDecimals().then(Why.say(f -> "The biggest number that divides both " + Why.n(f.whole()) + " and " + f.dec() + " is " + NumberSets.gcd(f.whole(), f.dec()) + ".")));
        // Added 2026-12-31 so Oblivion stays in double digits: the 8 worst rolls all share a factor
        // (518,026 and 58 are both even), while the next 18 are Strangers.
        list.add(MATH, "common-ground", "Common ground", "The whole part and the decimals share a factor bigger than 1, like 518,026.58 (both even)",
                "518,026.58", f -> f.whole() >= 2 && f.dec() >= 2 && NumberSets.gcd(f.whole(), f.dec()) > 1).explain(Why.wholeAndDecimals().then(Why.say(f -> "The biggest number that divides both " + Why.n(f.whole()) + " and " + f.dec() + " is " + NumberSets.gcd(f.whole(), f.dec()) + ".")));
        list.add(MATH, "clean-division", "Clean division", "The whole part divides evenly by the decimals (.02 or more)",
                "96.12", f -> f.dec() >= 2 && f.whole() % f.dec() == 0).explain(Why.wholeAndDecimals().then(Why.say(f -> f.dec() == 0 ? "The decimals are 0, and nothing divides by 0." : Why.n(f.whole()) + " ÷ " + f.dec() + " = " + Why.n(f.whole() / f.dec()) + (f.whole() % f.dec() == 0 ? " exactly." : ", remainder " + f.whole() % f.dec() + "."))));
        // Clean division takes .02 or more; Perfect fit starts at a nickel, so the two stay different.
        list.add(MATH, "perfect-fit", "Perfect fit", "The whole part divides evenly by the decimals (a nickel, .05, or more)",
                "500.25", f -> f.dec() >= 5 && f.whole() % f.dec() == 0)
                .explain(Why.wholeAndDecimals().then(Why.say(f -> f.dec() == 0 ? "The decimals are 0, and nothing divides by 0."
                        : Why.n(f.whole()) + " ÷ " + f.dec() + " = " + Why.n(f.whole() / f.dec())
                        + (f.whole() % f.dec() == 0 ? " exactly." : ", remainder " + f.whole() % f.dec() + "."))));
        list.add(MATH, "prime-couple", "Prime couple", "The whole part and the decimals are both prime", "7,919.13",
                f -> prime(f.whole()) && prime(f.dec())).explain(Why.andTheDecimals().then(Why.factors(Why.Source.WHOLE_PART).then(Why.say(f -> "The decimals, " + f.dec() + ", are " + Why.primeOrNot(f.dec()) + "."))));
        list.add(MATH, "square-ending", "Square ending",
                "The decimals are the last two digits of the whole part squared, like 12.44 (12² = 144)", "12.44",
                f -> f.whole() >= 10 && f.dec() == f.whole() * f.whole() % 100).explain(Why.wholeAndDecimals().then(Why.say(f -> Why.n(f.whole()) + "² = " + Why.n(f.whole() * f.whole()) + ", which ends in " + String.format("%02d", f.whole() * f.whole() % 100) + ".")));
        list.add(MATH, "square-couple", "Square couple", "The whole part and the decimals are both perfect squares",
                "1,024.49", f -> f.dec() >= 1 && NumberSets.isSquare(f.dec()) && NumberSets.isSquare(f.whole())).explain(Why.andTheDecimals().then(Why.root(Why.Source.WHOLE_PART, 2).then(Why.say(f -> "The decimals, " + f.dec() + (NumberSets.isSquare(f.dec()) ? ", are" : ", aren't") + " a perfect square."))));
        list.add(MATH, "pythagorean", "Pythagorean", "Whole² + decimals² is a perfect square: 12² + 5² = 13²", "12.05",
                f -> f.whole() >= 1 && f.dec() >= 1
                        && NumberSets.isSquare(f.whole() * f.whole() + (long) f.dec() * f.dec())).explain(Why.wholeAndDecimals().then(Why.say(f -> { long w = f.whole(), d = f.dec(), s = w * w + d * d, r = (long) Math.sqrt(s); return Why.n(w) + "² + " + d + "² = " + Why.n(s) + (r * r == s ? ", which is " + Why.n(r) + "²." : ", which isn't a perfect square (it falls between " + Why.n(r) + "² and " + Why.n(r + 1) + "²)."); })));
        list.add(MATH, "stacked-up", "Stacked up", "The whole part is 1 + 2 + ... + the decimals: 1 + ... + 98 = 4,851",
                "4,851.98", f -> f.dec() >= 1 && f.whole() == (long) f.dec() * (f.dec() + 1) / 2).explain(Why.wholeAndDecimals().then(Why.say(f -> "1 + 2 + ... + " + f.dec() + " = " + f.dec() + " × " + (f.dec() + 1) + " ÷ 2 = " + Why.n((long) f.dec() * (f.dec() + 1) / 2) + ".")));
        list.add(MATH, "prime-position", "Prime position", "The whole part is the n-th prime, n = the decimals: 29 is the 10th",
                "29.10", f -> f.dec() >= 1 && f.whole() == firstPrimes[f.dec()]).explain(Why.wholeAndDecimals().then(Why.say(f -> f.dec() == 0 ? "The decimals are 0, and there is no 0th prime." : "The " + Why.ordinal(f.dec()) + " prime is " + Why.n(Why.nthPrime(f.dec())) + ".")));
        list.add(MATH, "fibonacci-position", "Fibonacci position",
                "The whole part is the n-th Fibonacci number, n = the decimals (3 or more): 6,765 is the 20th", "6,765.20",
                f -> f.dec() >= 3 && f.whole() == fibonacciNumber(f.dec())).explain(Why.wholeAndDecimals().then(Why.say(f -> "The " + Why.ordinal(f.dec()) + " Fibonacci number (1, 1, 2, 3, 5 ...) is " + Why.n(Why.nthFibonacci(f.dec())) + ".")));
    }

    /** The n-th Fibonacci number (F1 = F2 = 1), or -1 if it is past 1,000,000. */
    private static long fibonacciNumber(int n) {
        long a = 0, b = 1;
        for (int i = 0; i < n; i++) {
            long next = a + b;
            a = b;
            b = next;
            if (a > NumberSets.MAX_WHOLE) return -1;
        }
        return a;
    }

    /** All the digits read as one number, like Prime suspect: 35,245.78 → 3,524,578. */
    private static void addHiddenNumbers(CategoryList list) {
        BitSet fibonacci = new BitSet();
        for (long a = 0, b = 1; a <= Roll.MAX; ) {
            fibonacci.set((int) a);
            long next = a + b;
            a = b;
            b = next;
        }
        list.add(MATH, "hidden-triangular", "Hidden triangular", "All the digits, read as one number, are triangular: 50.50 → 5,050",
                "50.50", f -> NumberSets.isTriangular(f.abs())).explain(Why.inSet(Why.Source.ALL_DIGITS, (java.util.function.LongPredicate) NumberSets::isTriangular));
        list.add(MATH, "hidden-rectangle", "Hidden rectangle", "All the digits, read as one number, are n × (n + 1): 1.10 → 110 = 10 × 11",
                "1.10", f -> NumberSets.isPronic(f.abs())).explain(Why.inSet(Why.Source.ALL_DIGITS, (java.util.function.LongPredicate) NumberSets::isPronic));
        list.add(MATH, "hidden-fibonacci", "Hidden Fibonacci", "All the digits, read as one number, are a Fibonacci number",
                "35,245.78", f -> fibonacci.get((int) f.abs())).explain(Why.inSet(Why.Source.ALL_DIGITS, fibonacci));
    }

    private static BitSet pell() {
        BitSet s = new BitSet(NumberSets.MAX_WHOLE + 1);
        long a = 0, b = 1;
        while (a <= NumberSets.MAX_WHOLE) {
            s.set((int) a);
            long next = 2 * b + a;
            a = b;
            b = next;
        }
        return s;
    }

    // ---------------------------------------------------------------- tier fillers (added 2026-12-19)

    private static void addTierFillers(CategoryList list) {
        list.add(MATH, "stubborn", "Stubborn", "Multiply the digits together, then again: it takes 8 or more rounds to reach one digit",
                "698,892.49", f -> multiplicativePersistence(f) >= 8).explain(Why.persistence());
        java.util.Set<Long> areas = new java.util.HashSet<>();
        for (int r = 1; Math.PI * r * r <= NumberSets.MAX_WHOLE; r++) areas.add(Math.round(Math.PI * r * r * 100));
        list.add(MATH, "circle-area", "Circle area", "The area of a circle with a whole-number radius, to the cent: 3.14, 12.57, 28.27 ...",
                "12.57", f -> areas.contains(f.abs())).explain(Why.say(f -> { long r = Math.max(1, Math.round(Math.sqrt(f.abs() / 100.0 / Math.PI))); return "Ignoring the sign, it is " + Why.size(f) + ". The closest circle: radius " + r + ", area π × " + r + "² = " + Why.cents(Math.round(Math.PI * r * r * 100)) + "."; }));
        BitSet primeStack = new BitSet();
        long sum = 0;
        for (int p = 2; ; p++) {
            if (!NumberSets.isPrime(p)) continue;
            sum += p;
            if (sum > NumberSets.MAX_WHOLE) break;
            primeStack.set((int) sum);
        }
        list.whole(MATH, "prime-stack", "Prime stack", "The first primes added up: 2 + 3 + 5 + 7 + ... like 17, 28 or 1,060",
                "-1,060.00", primeStack);
        list.whole(MATH, "hex-letters", "Hex letters", "Written in hexadecimal it uses only letters: 48,879 = BEEF",
                "48,879.00", NumberSets.where(n -> n > 0 && Long.toHexString(n).matches("[a-f]+")));
        list.add(MATH, "first-primes", "First primes", "Has 2357 in it, the first four primes", "212,357.03",
                f -> f.contains("2357")).explain(Why.contains("2357"));
        list.add(MATH, "square-start", "Square start", "Has 14916 in it, the first squares: 1, 4, 9, 16", "514,916.92",
                f -> f.contains("14916")).explain(Why.contains("14916"));
        BitSet chart = new BitSet();
        for (int a = 1; a <= 12; a++) for (int b = 1; b <= 12; b++) chart.set(a * b);
        list.add(MATH, "times-table-chart", "Times table chart", "The whole part is an answer on the 12 × 12 times table, like 56 or 132",
                "132.07", f -> f.whole() <= 144 && chart.get((int) f.whole())).explain(Why.inSet(Why.Source.WHOLE_PART, chart));
        list.add(MATH, "gauss-sum", "Gauss sum", "Has 5050 in it: 1 + 2 + ... + 100, the sum young Gauss found", "505,065.03",
                f -> f.contains("5050")).explain(Why.contains("5050"));
    }

    /** How many times the digits must be multiplied together to reach a single digit. */
    private static int multiplicativePersistence(RollFacts f) {
        if (f.len() < 2) return 0;
        long n = 1;
        for (int i = 0; i < f.len(); i++) n *= f.digit(i);
        int rounds = 1;
        while (n >= 10) {
            long p = 1;
            for (long x = n; x > 0; x /= 10) p *= x % 10;
            n = p;
            rounds++;
        }
        return rounds;
    }

    // ---------------------------------------------------------------- obvious ideas (added 2026-12-19)

    private static void addObviousIdeas(CategoryList list) {
        java.util.Set<Long> angles = java.util.Set.of(30L, 45L, 60L, 90L, 180L, 270L, 360L);
        list.add(MATH, "angle", "Angle", "The whole part is a famous angle: 30, 45, 60, 90, 180, 270 or 360 degrees", "180.26",
                f -> angles.contains(f.whole())).explain(Why.inSet(Why.Source.WHOLE_PART, angles));
    }

    // ---------------------------------------------------------------- similar ideas (added 2026-12-19)

    private static void addSimilarIdeas(CategoryList list) {
        list.add(MATH, "few-bits", "Few bits", "The whole part has at most three 1s in binary: 4,736 = 1001010000000", "4,736.93",
                f -> f.whole() > 0 && Long.bitCount(f.whole()) <= 3).explain(Why.binary(Why.Source.WHOLE_PART));
        java.util.Set<Long> rims = new java.util.HashSet<>();
        for (int r = 1; 2 * Math.PI * r <= NumberSets.MAX_WHOLE; r++) rims.add(Math.round(2 * Math.PI * r * 100));
        list.add(MATH, "circumference", "Circumference", "The distance around a circle with a whole-number radius, to the cent: 6.28, 12.57, 18.85 ...",
                "6.28", f -> rims.contains(f.abs())).explain(Why.say(f -> { long r = Math.max(1, Math.round(f.abs() / 100.0 / (2 * Math.PI))); return "Ignoring the sign, it is " + Why.size(f) + ". The closest circle: radius " + r + ", distance around 2 × π × " + r + " = " + Why.cents(Math.round(2 * Math.PI * r * 100)) + "."; }));
        list.add(MATH, "binary-palindrome", "Binary palindrome", "A whole number that reads the same both ways in binary: 9 = 1001",
                "75,465.00", f -> {
                    long w = f.whole();
                    return f.isWhole() && w > 0 && (Long.reverse(w) >>> Long.numberOfLeadingZeros(w)) == w;
                }).explain(Why.binary(Why.Source.WHOLE_NUMBER));
        list.add(MATH, "power-of-two-floor", "Power of two floor", "The whole part is a power of 2, any decimals", "65,536.48",
                f -> f.whole() > 0 && Long.bitCount(f.whole()) == 1).explain(Why.powerOf(Why.Source.WHOLE_PART, 2));
        java.util.Set<Long> factorials = java.util.Set.of(1L, 2L, 6L, 24L, 120L, 720L, 5_040L, 40_320L, 362_880L);
        list.add(MATH, "factorial-floor", "Factorial floor", "The whole part is a factorial (1, 2, 6, 24, 120 ... 362,880), any decimals",
                "5,040.17", f -> factorials.contains(f.whole())).explain(Why.inSet(Why.Source.WHOLE_PART, factorials));
        list.add(MATH, "fibonacci-start", "Fibonacci start", "Has 11235 in it, the start of the Fibonacci sequence: 1, 1, 2, 3, 5",
                "211,235.69", f -> f.contains("11235")).explain(Why.contains("11235"));
    }

    // ---------------------------------------------------------------- even-step fillers (added 2026-12-19)

    private static void addEvenStepFillers(CategoryList list) {
        list.add(MATH, "twin-prime-floor", "Twin prime floor", "The whole part is a prime with another prime 2 away, like 41 (43), any decimals",
                "41.08", f -> {
                    long w = f.whole();
                    return NumberSets.isPrime(w) && (NumberSets.isPrime(w + 2) || (w >= 2 && NumberSets.isPrime(w - 2)));
                }).explain(Why.factors(Why.Source.WHOLE_PART).then(Why.nearbyPrimes(Why.Source.WHOLE_PART, 2)));
        String[] constants = {"31415926", "27182818", "16180339", "14142135", "17320508"};   // π, e, φ, √2, √3
        list.add(MATH, "constant-digits", "Constant digits", "The digits are the start of π, e, φ, √2 or √3 (three to eight digits): 314,159.26 or 1,414.21",
                "314,159.26", f -> {
                    if (f.len() < 3) return false;
                    for (String k : constants) if (k.startsWith(f.digits())) return true;
                    return false;
                }).explain(Why.intro(Why.Source.ALL_DIGITS).then(Why.say(f -> "The constants start: π 31415926, e 27182818, φ 16180339, √2 14142135, √3 17320508.")));
        java.util.Set<Long> golden = new java.util.HashSet<>();
        double phi = (1 + Math.sqrt(5)) / 2;
        for (int n = 1; Math.pow(phi, n) <= NumberSets.MAX_WHOLE; n++) golden.add(Math.round(Math.pow(phi, n) * 100));
        list.add(MATH, "golden-powers", "Golden powers", "The golden ratio to a whole power, to the cent: 1.62, 2.62, 4.24, 6.85, 11.09 ...",
                "11.09", f -> golden.contains(f.abs())).explain(Why.say(f -> { long k = Math.max(1, Math.round(Math.log(Math.max(1, f.abs()) / 100.0) / Math.log(phi))); return "Ignoring the sign, it is " + Why.size(f) + ". The closest power: φ" + Why.power((int) k) + " = " + Why.cents(Math.round(Math.pow(phi, k) * 100)) + "."; }));
        java.util.Set<Long> cubeSums = new java.util.HashSet<>();
        for (long n = 1; (n * (n + 1) / 2) * (n * (n + 1) / 2) <= NumberSets.MAX_WHOLE; n++) {
            long t = n * (n + 1) / 2;
            cubeSums.add(t * t * 100);
        }
        list.add(MATH, "sum-of-cubes", "Sum of cubes", "1³ + 2³ + ... + n³, exactly: 1, 9, 36, 100, 225 ...", "3,025.00",
                f -> cubeSums.contains(f.abs())).explain(Why.root(Why.Source.WHOLE_NUMBER, 2).then(Why.say(f -> "1³ + 2³ + ... + n³ always equals (1 + 2 + ... + n)², so the numbers that fit are squares of 1, 3, 6, 10, 15 ...")));
        list.add(MATH, "prime-cube", "Prime cube", "A prime cubed, exactly: 8, 27, 125 ... 970,299", "1,331.00",
                f -> {
                    if (!f.isWhole()) return false;
                    long r = Math.round(Math.cbrt(f.whole()));
                    return r * r * r == f.whole() && NumberSets.isPrime(r);
                }).explain(Why.factors(Why.Source.WHOLE_NUMBER));
    }

    // ---------------------------------------------------------------- even-step fillers, batch 2 (added 2026-12-19)

    private static void addEvenStepFillersTwo(CategoryList list) {
        list.add(MATH, "full-circle", "Full circle", "Has 360 in it, the degrees in a circle", "1,360.25", f -> f.contains("360")).explain(Why.contains("360"));
        wholeIn(list, "three-divisors", "Three divisors",
                "The whole part is a prime squared (4, 9, 25, 49 ...), so it has exactly three divisors, any decimals", "49.30",
                NumberSets.where(n -> {
                    long r = Math.round(Math.sqrt(n));
                    return r * r == n && NumberSets.isPrime(r);
                }));
        wholeIn(list, "tetrahedral-floor", "Tetrahedral floor",
                "The whole part is a tetrahedral number (1, 4, 10, 20, 35 ...), balls in a triangle pyramid, any decimals", "35.80",
                sequence(n -> n * (n + 1) * (n + 2) / 6));
        wholeIn(list, "palindromic-prime-floor", "Palindromic prime floor",
                "The whole part is a prime that reads the same both ways, like 131, any decimals", "131.77",
                NumberSets.where(n -> NumberSets.isPrime(n)
                        && new StringBuilder(Long.toString(n)).reverse().toString().equals(Long.toString(n))));
        java.util.BitSet lucas = new java.util.BitSet();
        for (long a = 2, b = 1; a <= NumberSets.MAX_WHOLE; ) {
            lucas.set((int) a);
            long next = a + b;
            a = b;
            b = next;
        }
        wholeIn(list, "lucas-floor", "Lucas floor", "The whole part is in the sequence 2, 1, 3, 4, 7, 11, 18 ..., any decimals", "47.19", lucas);
        wholeIn(list, "mersenne-floor", "Mersenne floor", "The whole part is one less than a power of 2 (1, 3, 7, 15, 31 ...), any decimals",
                "127.50", sequence(n -> (1L << n) - 1));
        java.util.BitSet catalan = new java.util.BitSet();
        for (long x : new long[] {1, 2, 5, 14, 42, 132, 429, 1_430, 4_862, 16_796, 58_786, 208_012, 742_900}) catalan.set((int) x);
        wholeIn(list, "catalan-floor", "Catalan floor", "The whole part is a Catalan number (1, 2, 5, 14, 42, 132 ...), any decimals",
                "132.42", catalan);
        wholeIn(list, "power-of-three-floor", "Power of three floor", "The whole part is a power of 3 (1, 3, 9 ... 531,441), any decimals",
                "729.05", sequence(n -> Math.round(Math.pow(3, n - 1))));
        wholeIn(list, "power-of-ten-floor", "Power of ten floor", "The whole part is 1, 10, 100 ... 1,000,000, any decimals",
                "1,000.37", sequence(n -> Math.round(Math.pow(10, n - 1))));
    }

    /** Matches when the whole part (any decimals) is in the set. */
    private static void wholeIn(CategoryList list, String id, String name, String description, String example, java.util.BitSet set) {
        list.add(MATH, id, name, description, example, f -> set.get((int) f.whole()))
                .explain(Why.inSet(Why.Source.WHOLE_PART, set));
    }

    /** term(1), term(2), ... up to MAX_WHOLE; the terms must grow. */
    private static java.util.BitSet sequence(java.util.function.LongUnaryOperator term) {
        java.util.BitSet set = new java.util.BitSet();
        for (long n = 1; term.applyAsLong(n) <= NumberSets.MAX_WHOLE; n++) set.set((int) term.applyAsLong(n));
        return set;
    }

    // ---------------------------------------------------------------- even-step fillers, batch 3 (added 2026-12-19)

    private static void addEvenStepFillersThree(CategoryList list) {
        java.util.BitSet twoCubes = new java.util.BitSet();
        for (long a = 1; 2 * a * a * a <= NumberSets.MAX_WHOLE; a++)
            for (long b = a; a * a * a + b * b * b <= NumberSets.MAX_WHOLE; b++) twoCubes.set((int) (a * a * a + b * b * b));
        wholeIn(list, "two-cubes", "Two cubes", "The whole part is two cubes added, like 1,000 + 729 = 1,729, any decimals", "1,729.00", twoCubes);
        java.util.BitSet nearCube = new java.util.BitSet();
        for (long n = 1; n * n * n - 1 <= NumberSets.MAX_WHOLE; n++) {
            nearCube.set((int) (n * n * n - 1));
            if (n * n * n + 1 <= NumberSets.MAX_WHOLE) nearCube.set((int) (n * n * n + 1));
        }
        wholeIn(list, "near-cube", "Near cube", "The whole part is one away from a perfect cube, like 7 or 28, any decimals", "28.40", nearCube);

        java.util.List<String> primes = new java.util.ArrayList<>();
        for (int p = 2; p < 100; p++) if (NumberSets.isPrime(p)) primes.add(p + ".00");
        list.exactly(MATH, "small-prime", "Small prime", "A prime under 100, exactly: 2.00, 3.00, 5.00 ... 97.00", "97.00", primes.toArray(String[]::new));
        list.exactly(MATH, "square-root-cents", "Root to the cent",
                "The square root of 2 to 50 (not a perfect square), to the cent: 1.41, 1.73, 2.24, 2.45 ...", "2.24",
                roundedToCents(java.util.stream.IntStream.rangeClosed(2, 50).filter(n -> Math.sqrt(n) % 1 != 0).mapToDouble(Math::sqrt)));
        list.exactly(MATH, "powers-of-e", "Powers of e", "e to a whole power, to the cent: 2.72, 7.39, 20.09, 54.60 ...", "7.39",
                roundedToCents(java.util.stream.IntStream.rangeClosed(1, 13).mapToDouble(Math::exp)));
        list.exactly(MATH, "powers-of-pi", "Powers of pi", "π to a whole power, to the cent: 3.14, 9.87, 31.01, 97.41 ...", "9.87",
                roundedToCents(java.util.stream.IntStream.rangeClosed(1, 12).mapToDouble(n -> Math.pow(Math.PI, n))));
        java.util.List<String> mersenne = new java.util.ArrayList<>();
        for (int n = 1; n <= 19; n++) mersenne.add(((1L << n) - 1) + ".00");
        list.exactly(MATH, "mersenne-number", "Mersenne number", "One less than a power of 2, exactly: 1, 3, 7, 15, 31 ... 524,287", "127.00",
                mersenne.toArray(String[]::new));
        list.exactly(MATH, "deep-constants", "Deep constants",
                "0.58 (Euler-Mascheroni), 1.20 (Apéry), 0.92 (Catalan), 4.67 and 2.50 (Feigenbaum), 2.69 (Khinchin), 1.30 (Conway) or 1.32 (plastic ratio)",
                "0.58", "0.58", "1.20", "0.92", "4.67", "2.50", "2.69", "1.30", "1.32");

        hidden(list, "hidden-fifth-power", "Hidden fifth power", "a whole number to the 5th power", "2.43", n -> {
            long r = Math.round(Math.pow(n, 0.2));
            return r * r * r * r * r == n;
        }, Why.root(Why.Source.ALL_DIGITS, 5));
        java.util.Set<Long> lucas = new java.util.HashSet<>();
        for (long a = 2, b = 1; a <= Roll.MAX; ) {
            lucas.add(a);
            long next = a + b;
            a = b;
            b = next;
        }
        hidden(list, "hidden-lucas", "Hidden Lucas", "in the sequence 2, 1, 3, 4, 7, 11, 18 ...", "1.23", lucas::contains,
                Why.inSet(Why.Source.ALL_DIGITS, lucas));
        hidden(list, "hidden-power-of-three", "Hidden power of three", "a power of 3", "7.29", n -> {
            while (n % 3 == 0) n /= 3;
            return n == 1;
        }, Why.powerOf(Why.Source.ALL_DIGITS, 3));
        java.util.Set<Long> factorials = java.util.Set.of(1L, 2L, 6L, 24L, 120L, 720L, 5_040L, 40_320L, 362_880L, 3_628_800L, 39_916_800L);
        hidden(list, "hidden-factorial", "Hidden factorial", "a factorial (1, 2, 6, 24, 120 ...)", "50.40", factorials::contains,
                Why.inSet(Why.Source.ALL_DIGITS, factorials));
        java.util.Set<Long> perfect = java.util.Set.of(6L, 28L, 496L, 8_128L, 33_550_336L);
        hidden(list, "hidden-perfect", "Hidden perfect", "a perfect number: 6, 28, 496, 8,128 or 33,550,336", "335,503.36", perfect::contains,
                Why.inSet(Why.Source.ALL_DIGITS, perfect));
    }

    /** Ignore the decimal point: the digits, read as one number, pass the test. */
    private static void hidden(CategoryList list, String id, String name, String what, String example, java.util.function.LongPredicate test) {
        hidden(list, id, name, what, example, test, Why.inSet(Why.Source.ALL_DIGITS, n -> n > 0 && test.test(n)));
    }

    /** The same, with its own explainer (for sets too sparse to search around the number). */
    private static void hidden(CategoryList list, String id, String name, String what, String example,
                               java.util.function.LongPredicate test, Explainer why) {
        list.add(MATH, id, name, "The digits, read as one number, make " + what, example, f -> f.abs() > 0 && test.test(f.abs()))
                .explain(why);
    }

    /** Each value rounded to the cent, written like 2.24 (only values up to the biggest roll). */
    private static String[] roundedToCents(java.util.stream.DoubleStream values) {
        return values.filter(v -> v <= NumberSets.MAX_WHOLE).mapToObj(v -> String.format("%.2f", v)).toArray(String[]::new);
    }

    // ---------------------------------------------------------------- even-step fillers, batch 4 (added 2026-12-19)

    private static void addEvenStepFillersFour(CategoryList list) {
        hidden(list, "hidden-sixth-power", "Hidden sixth power", "a whole number to the 6th power", "40.96", n -> {
            long r = Math.round(Math.pow(n, 1.0 / 6));
            return r * r * r * r * r * r == n;
        }, Why.root(Why.Source.ALL_DIGITS, 6));
        java.util.Set<Long> pell = new java.util.HashSet<>();
        for (long a = 1, b = 2; a <= Roll.MAX; ) {
            pell.add(a);
            long next = 2 * b + a;
            a = b;
            b = next;
        }
        hidden(list, "hidden-pell", "Hidden Pell", "in the sequence 1, 2, 5, 12, 29, 70, 169 ...", "1.69", pell::contains,
                Why.inSet(Why.Source.ALL_DIGITS, pell));
        java.util.Set<Long> tribonacci = new java.util.HashSet<>();
        for (long a = 1, b = 1, c = 2; a <= Roll.MAX; ) {
            tribonacci.add(a);
            long next = a + b + c;
            a = b;
            b = c;
            c = next;
        }
        hidden(list, "hidden-tribonacci", "Hidden tribonacci", "in the sequence 1, 1, 2, 4, 7, 13, 24, 44 ... (each is the three before added)", "2.74",
                tribonacci::contains, Why.inSet(Why.Source.ALL_DIGITS, tribonacci));
        java.util.Set<String> fractions = new java.util.TreeSet<>();
        for (int b = 2; b <= 10; b++) for (int a = 1; a < b; a++) fractions.add(String.format("0.%02d", Math.round(100.0 * a / b)));
        list.exactly(MATH, "fraction-cents", "Simple fraction", "A fraction with a bottom number up to 10, to the cent: 0.50, 0.33, 0.67, 0.38 (3/8) ...",
                "0.38", fractions.toArray(String[]::new));
        java.util.Set<String> products = new java.util.TreeSet<>();
        for (int a = 1; a <= 10; a++) for (int b = 1; b <= 10; b++) products.add(a * b + ".00");
        list.exactly(MATH, "times-table-answer", "Times-table answer", "An answer in the 10 × 10 times table, exactly: 1, 2 ... 56 ... 100", "56.00",
                products.toArray(String[]::new));
        list.exactly(MATH, "quarter-turns", "Quarter turns", "90, 180, 270 or 360: right angles, in degrees", "270.00",
                "90.00", "180.00", "270.00", "360.00");
    }

    // ---------------------------------------------------------------- obvious gaps (added 2026-12-20)

    private static void addThemeGaps(CategoryList list) {
        wholeIn(list, "power-of-eleven", "Power of eleven",
                "The whole part is 11, 121, 1,331, 14,641 or 161,051, rows of Pascal's triangle, any decimals",
                "1,331.62", sequence(n -> Math.round(Math.pow(11, n))));
    }
}
