package com.alexander.roller.rarity;

import java.util.Collections;
import java.util.List;

/**
 * THE list of rarity categories, built from one file per theme:
 *
 * <ul>
 * <li>{@link SignAndSizeCategories}: positive or negative, and how far from zero</li>
 * <li>{@link DecimalCategories}: the two digits after the point</li>
 * <li>{@link DigitPatternCategories}: runs, staircases, palindromes and shapes</li>
 * <li>{@link DigitMixCategories}: which digits appear and what they add up to</li>
 * <li>{@link DivisibilityCategories}: what the digits divide by</li>
 * <li>{@link RoundNumberCategories}: multiples of 10, 100, 1,000 ...</li>
 * <li>{@link MathCategories}: famous number sets (primes, squares, Fibonacci ...)</li>
 * <li>{@link FamousNumberCategories}: exact values like 3.14</li>
 * </ul>
 *
 * <p>To add, remove or rename a category, edit its theme file, then run
 * OddsCalculator and LeaderboardCalculator. Tiers are never written by hand: they
 * come from each category's exact odds.
 */
public final class Categories {

    public static final List<Category> ALL = Collections.unmodifiableList(build());

    private Categories() {}

    private static List<Category> build() {
        CategoryList list = new CategoryList();
        SignAndSizeCategories.addTo(list);
        DecimalCategories.addTo(list);
        DigitPatternCategories.addTo(list);
        DigitMixCategories.addTo(list);
        DivisibilityCategories.addTo(list);
        RoundNumberCategories.addTo(list);
        MathCategories.addTo(list);
        GameCategories.addTo(list);
        ScienceCategories.addTo(list);
        ComputerCategories.addTo(list);
        FamousNumberCategories.addTo(list); // Mirror world uses every famous number added before it
        WideRangeCategories.addTo(list);    // added for the ±5,000,000.00 range
        return list.categories();
    }
}
