package com.alexander.roller.rarity;

import java.util.BitSet;
import java.util.function.LongPredicate;

/**
 * Lookup tables for the math categories. Each table answers "is this whole number
 * (0 to 1,000,000) a square / prime / Fibonacci number ...?" instantly, so a roll can
 * be checked against hundreds of categories without slow math on every roll.
 *
 * <p>Tables are built once, the first time this class is used.
 */
public final class NumberSets {

    public static final int MAX_WHOLE = 1_000_000;

    private NumberSets() {}

    // ---- Primes ----

    /** Primes up to 1,000,000 (for whole numbers). */
    public static final BitSet PRIMES = sieve(MAX_WHOLE);

    /** Primes up to 100,000,000 (for all digits read as one number). Built on first use. */
    private static final class BigPrimes {
        static final BitSet SET = sieve(100_000_000);
    }

    public static boolean isPrime(long n) {
        return n <= MAX_WHOLE ? PRIMES.get((int) n) : BigPrimes.SET.get((int) n);
    }

    /** Forces the large prime table to be built now (so the first roll isn't slow). */
    public static void warmUp() {
        BigPrimes.SET.size();
    }

    private static BitSet sieve(int max) {
        BitSet composite = new BitSet(max + 1);
        composite.set(0);
        composite.set(1);
        for (int i = 2; (long) i * i <= max; i++) {
            if (!composite.get(i)) {
                for (int j = i * i; j <= max && j > 0; j += i) composite.set(j);
            }
        }
        BitSet primes = new BitSet(max + 1);
        primes.set(0, max + 1);
        primes.andNot(composite);
        return primes;
    }

    // ---- Building whole-number sets ----

    /** Every whole number from 0 to 1,000,000 that passes the test. */
    public static BitSet where(LongPredicate test) {
        BitSet s = new BitSet(MAX_WHOLE + 1);
        for (int n = 0; n <= MAX_WHOLE; n++) if (test.test(n)) s.set(n);
        return s;
    }

    /** Exactly these whole numbers (any above 1,000,000 are ignored). */
    public static BitSet of(long... values) {
        BitSet s = new BitSet(MAX_WHOLE + 1);
        for (long v : values) if (v >= 0 && v <= MAX_WHOLE) s.set((int) v);
        return s;
    }

    /** f(0), f(1), f(2), ... while the value stays within 0..1,000,000. */
    public static BitSet sequence(java.util.function.LongUnaryOperator f) {
        BitSet s = new BitSet(MAX_WHOLE + 1);
        for (long n = 0; ; n++) {
            long v = f.applyAsLong(n);
            if (v > MAX_WHOLE) break;
            if (v >= 0) s.set((int) v);
        }
        return s;
    }

    /** All powers base^0, base^1, ... up to 1,000,000. */
    public static BitSet powersOf(long base) {
        BitSet s = new BitSet(MAX_WHOLE + 1);
        for (long v = 1; v <= MAX_WHOLE; v *= base) s.set((int) v);
        return s;
    }

    /** All k-th powers n^k up to 1,000,000, including 0. */
    public static BitSet kthPowers(int k) {
        return sequence(n -> {
            long v = 1;
            for (int i = 0; i < k; i++) {
                v *= n;
                if (v > MAX_WHOLE) return MAX_WHOLE + 1;
            }
            return v;
        });
    }

    /** Numbers in a two-term recurrence: a, b, a+b... (Fibonacci-like). */
    public static BitSet recurrence(long a, long b) {
        BitSet s = new BitSet(MAX_WHOLE + 1);
        while (a <= MAX_WHOLE) {
            s.set((int) a);
            long next = a + b;
            a = b;
            b = next;
        }
        return s;
    }

    // ---- Divisor-based sets ----

    /** Sum of proper divisors (divisors smaller than n) for every n up to 1,000,000. */
    static final long[] DIVISOR_SUM = new long[MAX_WHOLE + 1];
    /** Number of divisors for every n up to 1,000,000. */
    static final int[] DIVISOR_COUNT = new int[MAX_WHOLE + 1];

    static {
        for (int i = 1; i <= MAX_WHOLE; i++) {
            for (int j = i; j <= MAX_WHOLE; j += i) {
                DIVISOR_COUNT[j]++;
                if (j != i) DIVISOR_SUM[j] += i;
            }
        }
    }

    public static long properDivisorSum(int n) {
        return DIVISOR_SUM[n];
    }

    public static int divisorCount(int n) {
        return DIVISOR_COUNT[n];
    }

    /** Numbers with more divisors than every smaller number. */
    public static BitSet highlyComposite() {
        BitSet s = new BitSet(MAX_WHOLE + 1);
        int best = 0;
        for (int n = 1; n <= MAX_WHOLE; n++) {
            if (DIVISOR_COUNT[n] > best) {
                best = DIVISOR_COUNT[n];
                s.set(n);
            }
        }
        return s;
    }

    /** Members of amicable pairs: a's divisors add up to b and b's add up to a (a ≠ b). */
    public static BitSet amicable() {
        return where(n -> {
            if (n < 2) return false;
            long m = DIVISOR_SUM[(int) n];
            return m != n && m <= MAX_WHOLE && m > 0 && DIVISOR_SUM[(int) m] == n;
        });
    }

    /** Numbers that are a sum of two positive cubes in at least two different ways. */
    public static BitSet taxicab() {
        int[] ways = new int[MAX_WHOLE + 1];
        for (int a = 1; a * a * a <= MAX_WHOLE; a++) {
            for (int b = a; a * a * a + b * b * b <= MAX_WHOLE; b++) {
                ways[a * a * a + b * b * b]++;
            }
        }
        return where(n -> ways[(int) n] >= 2);
    }

    /** Happy numbers: repeatedly summing the squares of the digits reaches 1. */
    public static boolean isHappy(long n) {
        if (n == 0) return false;
        java.util.Set<Long> seen = new java.util.HashSet<>();
        while (n != 1 && seen.add(n)) {
            long s = 0;
            while (n > 0) {
                long d = n % 10;
                s += d * d;
                n /= 10;
            }
            n = s;
        }
        return n == 1;
    }

    /** Armstrong numbers: equal to the sum of their digits each raised to the digit count. */
    /**
     * A Kaprekar number: square n, split the square so the right part has as many
     * digits as n, and the two parts add up to n (45² = 2025 → 20 + 25 = 45).
     * The right part must not be 0, otherwise 10, 100, 1000 ... would all count.
     */
    public static boolean isSplitSquare(long n) {
        if (n == 1) return true; // 1² = 1 → 0 + 1
        if (n < 1) return false;
        long square = n * n;
        long cut = 1;
        while (cut <= n) cut *= 10;
        long right = square % cut;
        return right > 0 && square / cut + right == n;
    }

    public static boolean isArmstrong(long n) {
        String s = Long.toString(n);
        int k = s.length();
        long total = 0;
        for (char c : s.toCharArray()) total += (long) Math.pow(c - '0', k);
        return total == n;
    }

    public static boolean isPalindrome(long n) {
        String s = Long.toString(n);
        return new StringBuilder(s).reverse().toString().equals(s);
    }

    public static boolean isPerfectPower(long n, int k) {
        long r = Math.round(Math.pow(n, 1.0 / k));
        for (long c = Math.max(0, r - 1); c <= r + 1; c++) {
            long v = 1;
            for (int i = 0; i < k; i++) v *= c;
            if (v == n) return true;
        }
        return false;
    }
}
