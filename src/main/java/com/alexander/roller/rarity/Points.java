package com.alexander.roller.rarity;

import java.util.Arrays;

/**
 * How a roll's categories add up to its points: <b>diminishing returns</b>.
 *
 * <p>The rarest category a roll matches counts in full, the next rarest counts half, the
 * one after that a quarter, and so on, each half the one before:
 * <pre>points = p1 + p2/2 + p3/4 + p4/8 + ...   (p1 the rarest category's points)</pre>
 *
 * <p>Why not simply add them all up? Tiny numbers like 0.07 match dozens of categories
 * that mostly say the same thing ("small", "hidden 7", "short digits"), so a plain sum
 * paid them again and again for one property, and almost every top-tier number was
 * close to zero. With halving, the rarest match decides most of a roll's points and
 * piling up overlapping matches soon stops paying: the top tiers now hold famous numbers
 * such as -273.15 and ±1,000,000.00 instead of 1.00, 2.00 and 3.00.
 *
 * <p>RarityEngine (one roll) and LeaderboardCalculator (every roll) both call this, so
 * the website and leaderboard.csv always use the same formula.
 */
public final class Points {

    /**
     * A name for this formula. It is part of leaderboard.csv's fingerprint: change the
     * formula, change the name, and the app refuses to start until the leaderboard is
     * counted again.
     */
    static final String FORMULA = "diminishing-halves-v2-4dp";

    /**
     * Roll points are counted in hundredths (3,641.23 points → 364,123), while each
     * category's own points are whole numbers. The halving makes fractions of a point, and
     * keeping two decimals keeps them: that took the leaderboard from 52,475 different
     * totals to 1,218,273, and two random rolls now tie 1 time in 153,502 instead of 1 in
     * 1,657. (Points used to be 100 times smaller with four decimals; the stored numbers
     * are the same.)
     */
    public static final long SCALE = 100;

    private Points() {}

    /**
     * The combined points, in hundredths ({@link #SCALE}), of categories worth
     * {@code points[0..count)} whole points each, in any order. The array's first
     * {@code count} entries are sorted in place (callers pass a scratch array).
     */
    public static long combine(long[] points, int count) {
        Arrays.sort(points, 0, count);              // smallest first, so the rarest is last
        double total = 0;
        double weight = 1;
        for (int i = count - 1; i >= 0; i--) {
            total += points[i] * weight;
            weight /= 2;                             // halves are exact in a double
        }
        return Math.round(total * SCALE);            // whole points → hundredths
    }
}
