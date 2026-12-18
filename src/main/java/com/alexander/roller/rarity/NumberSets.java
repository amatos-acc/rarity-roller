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

    /** Armstrong numbers: equal to the sum of their digits each raised to the digit count. */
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

    // ---- Prime factors ----

    /** The smallest prime factor of every n from 2 to 1,000,000 (12 → 2, 35 → 5, 13 → 13). */
    static final int[] SMALLEST_FACTOR = new int[MAX_WHOLE + 1];

    static {
        for (int i = 2; i <= MAX_WHOLE; i++) {
            if (SMALLEST_FACTOR[i] == 0) {
                for (int j = i; j <= MAX_WHOLE; j += i) {
                    if (SMALLEST_FACTOR[j] == 0) SMALLEST_FACTOR[j] = i;
                }
            }
        }
    }

    /**
     * The prime factorization of n as {prime, exponent} pairs: 360 → [[2,3],[3,2],[5,1]].
     * Found by dividing by the smallest prime factor again and again.
     */
    public static java.util.List<int[]> factorize(int n) {
        java.util.List<int[]> factors = new java.util.ArrayList<>();
        while (n > 1) {
            int p = SMALLEST_FACTOR[n];
            int exponent = 0;
            while (n % p == 0) {
                n /= p;
                exponent++;
            }
            factors.add(new int[] {p, exponent});
        }
        return factors;
    }

    /** How many prime factors n has, counting repeats: 12 = 2 × 2 × 3 → 3. */
    public static int primeFactorCount(int n) {
        int total = 0;
        for (int[] f : factorize(n)) total += f[1];
        return total;
    }

    /** No prime factor appears twice (no square like 4, 9, 25 divides n). */
    public static boolean isSquareFree(int n) {
        if (n < 1) return false;
        for (int[] f : factorize(n)) if (f[1] > 1) return false;
        return true;
    }

    /** Every prime factor appears at least squared: 72 = 2³ × 3². */
    public static boolean isPowerful(int n) {
        if (n < 1) return false;
        for (int[] f : factorize(n)) if (f[1] < 2) return false;
        return true;
    }

    /** n is a single prime raised to the power 2 or more: 8, 9, 25, 28,561 ... */
    public static boolean isPrimePower(int n) {
        java.util.List<int[]> f = factorize(n);
        return f.size() == 1 && f.get(0)[1] >= 2;
    }

    /** No prime factor bigger than {@code limit}. */
    public static boolean isSmooth(int n, int limit) {
        if (n < 1) return false;
        for (int[] f : factorize(n)) if (f[0] > limit) return false;
        return true;
    }

    /** A composite whose digit sum equals the digit sum of its prime factors (with repeats). */
    public static boolean isSmith(int n) {
        if (n < 4 || PRIMES.get(n)) return false;
        int factorDigits = 0;
        for (int[] f : factorize(n)) factorDigits += f[1] * digitSum(f[0]);
        return factorDigits == digitSum(n);
    }

    // ---- Digits and small helpers ----

    public static int digitSum(long n) {
        int sum = 0;
        for (; n > 0; n /= 10) sum += (int) (n % 10);
        return sum;
    }

    /** The digits backwards: 107 → 701. */
    public static long reverse(long n) {
        long r = 0;
        for (; n > 0; n /= 10) r = r * 10 + n % 10;
        return r;
    }

    public static boolean isSquare(long n) {
        if (n < 0) return false;
        long r = Math.round(Math.sqrt(n));
        return r * r == n;
    }

    /** n = 1 + 2 + ... + k for some k: exactly when 8n + 1 is a perfect square. */
    public static boolean isTriangular(long n) {
        return isSquare(8 * n + 1);
    }

    /** n = k × (k + 1) for some k. */
    public static boolean isPronic(long n) {
        long k = (long) Math.sqrt(n);
        return k * (k + 1) == n;
    }

    /** Greatest common divisor, by Euclid's algorithm. */
    public static long gcd(long a, long b) {
        while (b != 0) {
            long t = a % b;
            a = b;
            b = t;
        }
        return a;
    }

    // ---- Named number families ----

    /** Steps for Collatz (halve if even, else 3n + 1) to reach 1. */
    public static int collatzSteps(long n) {
        if (n < 1) return -1;
        int steps = 0;
        while (n != 1) {
            n = n % 2 == 0 ? n / 2 : 3 * n + 1;
            steps++;
        }
        return steps;
    }

    /** The first k digits divide evenly by k, for every k: 381,654 → 3, 38, 381, 3816 ... */
    public static boolean isPolydivisible(long n) {
        if (n < 1) return false;
        String s = Long.toString(n);
        for (int k = 1; k <= s.length(); k++) {
            if (Long.parseLong(s.substring(0, k)) % k != 0) return false;
        }
        return true;
    }

    /** Equal to the sum of its digits' factorials: 145 = 1! + 4! + 5!. */
    public static boolean isFactorion(long n) {
        int[] factorial = {1, 1, 2, 6, 24, 120, 720, 5_040, 40_320, 362_880};
        long total = 0;
        long m = n;
        do {
            total += factorial[(int) (m % 10)];
            m /= 10;
        } while (m > 0);
        return total == n;
    }

    /** Its square ends in itself: 76² = 5,776. */
    public static boolean isAutomorphic(long n) {
        long mod = 10;
        while (mod <= n) mod *= 10;
        return n * n % mod == n;
    }

    /**
     * A Keith number: start a sequence with its digits, then keep adding the last k terms
     * (k = number of digits). 197: 1, 9, 7, 17, 33, 57, 107, 197 — it reaches itself.
     */
    public static boolean isKeith(long n) {
        if (n < 10) return false;
        String s = Long.toString(n);
        int k = s.length();
        long[] window = new long[k];
        for (int i = 0; i < k; i++) window[i] = s.charAt(i) - '0';
        long next = 0;
        for (int i = 0; next < n; i++) {
            next = 0;
            for (long x : window) next += x;
            window[i % k] = next;
        }
        return next == n;
    }

    /** Numbers no m + digitSum(m) can make (self numbers): 1, 3, 5, 7, 9, 20, 31 ... */
    public static BitSet selfNumbers() {
        BitSet made = new BitSet(MAX_WHOLE + 1);
        for (int m = 0; m <= MAX_WHOLE; m++) {
            long v = m + digitSum(m);
            if (v <= MAX_WHOLE) made.set((int) v);
        }
        BitSet s = new BitSet(MAX_WHOLE + 1);
        for (int n = 1; n <= MAX_WHOLE; n++) if (!made.get(n)) s.set(n);
        return s;
    }

    /**
     * Ulam's lucky numbers: start with the odd numbers 1, 3, 5, 7 ... The second number is 3,
     * so cross out every 3rd number left; the next survivor is 7, so cross out every 7th; and so on.
     */
    public static BitSet luckyNumbers() {
        int[] left = new int[MAX_WHOLE / 2 + 1];
        int size = 0;
        for (int v = 1; v <= MAX_WHOLE; v += 2) left[size++] = v;
        for (int i = 1; i < size && left[i] <= size; i++) {
            int step = left[i];
            int kept = 0;
            for (int j = 0; j < size; j++) {
                if ((j + 1) % step != 0) left[kept++] = left[j];
            }
            size = kept;
        }
        BitSet s = new BitSet(MAX_WHOLE + 1);
        for (int j = 0; j < size; j++) s.set(left[j]);
        return s;
    }

    /** A three-term recurrence a, b, c, then each term = (a + b) or (a + b + c). */
    public static BitSet recurrence3(long a, long b, long c, boolean addAllThree) {
        BitSet s = new BitSet(MAX_WHOLE + 1);
        while (a <= MAX_WHOLE) {
            s.set((int) a);
            long next = addAllThree ? a + b + c : a + b;
            a = b;
            b = c;
            c = next;
        }
        return s;
    }
}
