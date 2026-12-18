package com.alexander.roller.rarity;

import static com.alexander.roller.rarity.Theme.*;

import java.util.BitSet;

/** Math: whole numbers from famous number sets (primes, squares, Fibonacci ...). */
final class MathCategories {

    private MathCategories() {}

    static void addTo(CategoryList list) {
        BitSet primes = NumberSets.PRIMES;
        list.whole(MATH, "prime-time", "Prime time", "A whole number that is prime", "7,919.00", primes);
        list.whole(MATH, "twin-prime", "Twin prime", "A prime with another prime 2 away", "-1,031.00",
                NumberSets.where(n -> primes.get((int) n) && ((n >= 2 && primes.get((int) n - 2))
                        || (n + 2 <= NumberSets.MAX_WHOLE && primes.get((int) n + 2)))));
        list.whole(MATH, "palindromic-prime", "Palindromic prime", "A prime that reads the same both ways", "10,301.00",
                NumberSets.where(n -> primes.get((int) n) && NumberSets.isPalindrome(n)));
        list.whole(MATH, "happy-number", "Happy number", "Squaring and adding its digits over and over reaches 1", "-1,000.00",
                NumberSets.where(NumberSets::isHappy));
        list.whole(MATH, "perfect-square", "Perfect square", "A whole number times itself", "1,024.00", NumberSets.kthPowers(2));
        list.whole(MATH, "perfect-cube", "Perfect cube", "A whole number cubed", "3,375.00", NumberSets.kthPowers(3));
        list.whole(MATH, "fourth-power", "Fourth power", "A whole number to the 4th power", "-20,736.00", NumberSets.kthPowers(4));
        list.whole(MATH, "fifth-power", "Fifth power", "A whole number to the 5th power", "248,832.00", NumberSets.kthPowers(5));
        list.whole(MATH, "sixth-power", "Sixth power", "A whole number to the 6th power", "46,656.00", NumberSets.kthPowers(6));
        list.whole(MATH, "seventh-power", "Seventh power", "A whole number to the 7th power", "78,125.00", NumberSets.kthPowers(7));
        list.whole(MATH, "eighth-power", "Eighth power", "A whole number to the 8th power", "390,625.00", NumberSets.kthPowers(8));
        list.whole(MATH, "ninth-power", "Ninth power", "A whole number to the 9th power", "262,144.00", NumberSets.kthPowers(9));
        list.whole(MATH, "tenth-power", "Tenth power", "A whole number to the 10th power", "59,049.00", NumberSets.kthPowers(10));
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
        list.whole(MATH, "power-of-two", "Power of two", "1, 2, 4, 8, 16 ... up to 524,288", "65,536.00", NumberSets.powersOf(2));
        list.whole(MATH, "power-of-three", "Power of three", "1, 3, 9, 27 ... up to 531,441", "-59,049.00", NumberSets.powersOf(3));
        list.whole(MATH, "power-of-five", "Power of five", "1, 5, 25, 125 ... up to 390,625", "3,125.00", NumberSets.powersOf(5));
        list.whole(MATH, "power-of-seven", "Power of seven", "1, 7, 49, 343 ... up to 823,543", "-2,401.00", NumberSets.powersOf(7));
        list.whole(MATH, "power-of-ten", "Power of ten", "1, 10, 100 ... up to 1,000,000", "100,000.00", NumberSets.powersOf(10));
        list.whole(MATH, "perfect-number", "Perfect number", "Its smaller divisors add up to exactly itself: 6, 28, 496, 8,128",
                "496.00", NumberSets.of(6, 28, 496, 8_128));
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
                "284.00", NumberSets.amicable());
        list.whole(MATH, "highly-composite", "Highly composite", "Has more divisors than any smaller number", "5,040.00",
                NumberSets.highlyComposite());
        list.whole(MATH, "platonic", "Platonic", "Faces on a Platonic solid (dice): 4, 6, 8, 12 or 20", "20.00",
                NumberSets.of(4, 6, 8, 12, 20));
        list.whole(MATH, "month-length", "Month length", "Days in a month: 28, 29, 30 or 31", "31.00",
                NumberSets.of(28, 29, 30, 31));
        list.whole(MATH, "perfect-game", "Perfect game", "A perfect score: 147 (snooker), 180 (darts) or 300 (bowling)",
                "300.00", NumberSets.of(147, 180, 300));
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
}
