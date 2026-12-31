package com.alexander.roller.rarity;

import com.alexander.roller.roll.Roll;

/**
 * Everything a category might want to know about a roll, worked out once so that
 * hundreds of categories can each check it quickly.
 *
 * <p>The "digits" of a roll are its whole part followed by its two decimals, with no
 * sign, commas or point: 1,234.56 → 1 2 3 4 5 6, and 0.07 → 0 0 7.
 *
 * <p>This class is mutable on purpose: the odds calculator reuses one object per
 * thread for all 200 million rolls instead of creating 200 million objects.
 * Everywhere else, use {@link #of(Roll)}, which creates a fresh one.
 */
public final class RollFacts {

    private boolean negative;
    private long abs;
    private long whole;
    private int dec;
    private final int[] d = new int[9];
    private final int[] tmp = new int[9];
    private int len;
    private final int[] counts = new int[10];
    private int sum;
    private int distinct;
    private int longestRun;
    private int longestUp;
    private int longestDown;

    public static RollFacts of(Roll roll) {
        RollFacts f = new RollFacts();
        f.set(Math.abs(roll.hundredths()), roll.isNegative());
        return f;
    }

    /** Recomputes every fact for a new value (abs = size in hundredths). */
    void set(long abs, boolean negative) {
        this.abs = abs;
        this.negative = negative && abs != 0;
        this.whole = abs / 100;
        this.dec = (int) (abs % 100);

        // Digits, written backwards first, then flipped.
        int n = 0;
        long w = whole;
        tmp[n++] = dec % 10;
        tmp[n++] = dec / 10;
        do {
            tmp[n++] = (int) (w % 10);
            w /= 10;
        } while (w > 0);
        len = n;
        for (int i = 0; i < n; i++) d[i] = tmp[n - 1 - i];

        java.util.Arrays.fill(counts, 0);
        sum = 0;
        for (int i = 0; i < len; i++) {
            counts[d[i]]++;
            sum += d[i];
        }
        distinct = 0;
        for (int c : counts) if (c > 0) distinct++;

        // Longest stretch of equal digits, of +1 steps (1234) and of -1 steps (4321).
        int run = 1, up = 1, down = 1;
        longestRun = longestUp = longestDown = 1;
        for (int i = 1; i < len; i++) {
            run = d[i] == d[i - 1] ? run + 1 : 1;
            up = d[i] == d[i - 1] + 1 ? up + 1 : 1;
            down = d[i] == d[i - 1] - 1 ? down + 1 : 1;
            longestRun = Math.max(longestRun, run);
            longestUp = Math.max(longestUp, up);
            longestDown = Math.max(longestDown, down);
        }
    }

    // ---- Sign and size ----
    public boolean negative() { return negative; }
    /** Size in hundredths, ignoring the sign: -1,234.56 → 123456. */
    public long abs() { return abs; }
    /** Signed value in hundredths. */
    public long hundredths() { return negative ? -abs : abs; }
    /** Whole part without the sign: -1,234.56 → 1234. */
    public long whole() { return whole; }
    /** The two decimals as a number: 1,234.56 → 56, 3.07 → 7. */
    public int dec() { return dec; }
    public boolean isWhole() { return dec == 0; }
    public int tenths() { return dec / 10; }
    public int hundredthsDigit() { return dec % 10; }

    // ---- Digits ----
    public int len() { return len; }
    public int digit(int i) { return d[i]; }
    public int first() { return d[0]; }
    public int last() { return d[len - 1]; }
    /** How many times digit k appears. */
    public int count(int k) { return counts[k]; }
    public int sum() { return sum; }
    /** How many different digits appear. */
    public int distinct() { return distinct; }
    public int longestRun() { return longestRun; }
    public int longestUp() { return longestUp; }
    public int longestDown() { return longestDown; }
    public int maxDigit() { int m = 0; for (int i = 0; i < len; i++) m = Math.max(m, d[i]); return m; }
    public int minDigit() { int m = 9; for (int i = 0; i < len; i++) m = Math.min(m, d[i]); return m; }

    /**
     * Where the middle digit is, for a number with five, seven or nine digits, or -1 when there
     * is no single middle digit (an even number of digits, or fewer than five).
     */
    public static int middle(RollFacts f) {
        return f.len >= 5 && f.len % 2 == 1 ? f.len / 2 : -1;
    }

    public boolean isPalindrome() {
        for (int i = 0, j = len - 1; i < j; i++, j--) if (d[i] != d[j]) return false;
        return true;
    }

    /** True if every digit satisfies the test, e.g. allDigits(x -> x % 2 == 0). */
    public boolean allDigits(java.util.function.IntPredicate test) {
        for (int i = 0; i < len; i++) if (!test.test(d[i])) return false;
        return true;
    }

    /** True if the digits contain this run of digits somewhere, e.g. contains("007"). */
    public boolean contains(String pattern) {
        int m = pattern.length();
        outer:
        for (int i = 0; i + m <= len; i++) {
            for (int j = 0; j < m; j++) {
                if (d[i + j] != pattern.charAt(j) - '0') continue outer;
            }
            return true;
        }
        return false;
    }

    /** The digits as text, e.g. "123456". */
    public String digits() {
        StringBuilder sb = new StringBuilder(len);
        for (int i = 0; i < len; i++) sb.append(d[i]);
        return sb.toString();
    }

    /** The first k digits read as a number. */
    public long leading(int k) {
        long v = 0;
        for (int i = 0; i < k && i < len; i++) v = v * 10 + d[i];
        return v;
    }

    /** The last k digits read as a number. */
    public long trailing(int k) {
        long v = 0;
        for (int i = Math.max(0, len - k); i < len; i++) v = v * 10 + d[i];
        return v;
    }

    /** Flips only the sign, keeping every digit fact (used by the odds calculator). */
    void setNegative(boolean negative) {
        this.negative = negative && abs != 0;
    }
}
