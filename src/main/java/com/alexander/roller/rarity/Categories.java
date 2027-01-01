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
        ShapeCategories.addTo(list);        // the Shapes, Clock and calendar and Music themes (2026-12-31)
        ClockCategories.addTo(list);
        MusicCategories.addTo(list);
        FamousNumberCategories.addTo(list); // Mirror world uses every famous number added before it
        WideRangeCategories.addTo(list);    // added for the ±5,000,000.00 range
        return list.categories().stream().map(Categories::moveTheme).toList();
    }

    /** Time, music and shape categories from before the Clock and calendar and Music themes, moved into those themes and Shapes (2026-12-31). */
    private static final class Moved {
        // In its own class so it exists before ALL is built (static fields start in order).
        static final java.util.Map<String, Theme> MOVED = java.util.Map.ofEntries(
            java.util.Map.entry("timestamp", Theme.CLOCK), java.util.Map.entry("calendar-date", Theme.CLOCK),
            java.util.Map.entry("time-machine", Theme.CLOCK), java.util.Map.entry("stopwatch", Theme.CLOCK),
            java.util.Map.entry("year-and-month", Theme.CLOCK), java.util.Map.entry("clock-time", Theme.CLOCK),
            java.util.Map.entry("leap-day", Theme.CLOCK), java.util.Map.entry("month-days", Theme.CLOCK),
            java.util.Map.entry("month-length", Theme.CLOCK), java.util.Map.entry("minute-of-the-day", Theme.CLOCK),
            java.util.Map.entry("day-of-the-year", Theme.CLOCK), java.util.Map.entry("mirror-time", Theme.CLOCK),
            java.util.Map.entry("date-stamp", Theme.CLOCK), java.util.Map.entry("holiday-stamp", Theme.CLOCK),
            java.util.Map.entry("month-cents", Theme.CLOCK), java.util.Map.entry("year-length", Theme.CLOCK),
            java.util.Map.entry("seconds-counts", Theme.CLOCK), java.util.Map.entry("minutes-in-a-year", Theme.CLOCK),
            java.util.Map.entry("seconds-in-a-day", Theme.CLOCK), java.util.Map.entry("every-day", Theme.CLOCK),
            java.util.Map.entry("piano-keys", Theme.MUSIC), java.util.Map.entry("piano-range", Theme.MUSIC),
            java.util.Map.entry("concert-pitch", Theme.MUSIC), java.util.Map.entry("metronome", Theme.MUSIC),
            java.util.Map.entry("leap-year", Theme.CLOCK),
            java.util.Map.entry("upside-down", Theme.SHAPES), java.util.Map.entry("loopy", Theme.SHAPES));
    }

    private static Category moveTheme(Category c) {
        Theme to = Moved.MOVED.get(c.id());
        return to == null ? c : new Category(c.id(), to, c.name(), c.description(), c.example(), c.signAware(), c.rule(), c.explainer());
    }
}
