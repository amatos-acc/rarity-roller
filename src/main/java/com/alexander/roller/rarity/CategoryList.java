package com.alexander.roller.rarity;

import static com.alexander.roller.rarity.Theme.FAMOUS;

import java.util.ArrayList;
import java.util.BitSet;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.function.Predicate;

/**
 * Collects categories while the list is being built. Each theme file
 * (DecimalCategories, MathCategories ...) adds its categories through these helpers.
 */
final class CategoryList {

    private final List<Category> list = new ArrayList<>();
    private final Set<Long> famousBothSigns = new HashSet<>();

    /** A category whose rule ignores the sign. */
    void add(Theme theme, String id, String name, String description, String example, Predicate<RollFacts> rule) {
        list.add(new Category(id, theme, name, description, example, false, rule));
    }

    /** A category whose rule depends on the sign. */
    void addSigned(Theme theme, String id, String name, String description, String example,
                   Predicate<RollFacts> rule) {
        list.add(new Category(id, theme, name, description, example, true, rule));
    }

    /** A whole number (.00) that belongs to the given set. */
    void whole(Theme theme, String id, String name, String description, String example, BitSet set) {
        add(theme, id, name, description, example, f -> f.isWhole() && set.get((int) f.whole()));
    }

    /** Any one of several exact values, positive or negative, in any theme (not counted as famous). */
    void exactly(Theme theme, String id, String name, String description, String example, String... values) {
        java.util.Set<Long> set = new java.util.HashSet<>();
        for (String value : values) set.add(Math.abs(Category.parse(value)));
        add(theme, id, name, description, example, f -> set.contains(f.abs()));
    }

    /** Exactly one value, positive or negative: e.g. 3.14 or -3.14. */
    void famous(String id, String name, String description, String value) {
        long v = Math.abs(Category.parse(value));
        famousBothSigns.add(v);
        add(FAMOUS, id, name, description, value, f -> f.abs() == v);
    }

    /** Any one of several values, positive or negative: e.g. 212.00 °F or 100.00 °C. */
    void famousAny(String id, String name, String description, String example, String... values) {
        java.util.Set<Long> set = new java.util.HashSet<>();
        for (String value : values) set.add(Math.abs(Category.parse(value)));
        famousBothSigns.addAll(set);
        add(FAMOUS, id, name, description, example, f -> set.contains(f.abs()));
    }

    /** Exactly one signed value: e.g. only -273.15. */
    void famousSigned(String id, String name, String description, String value) {
        long v = Category.parse(value);
        addSigned(FAMOUS, id, name, description, value, f -> f.hundredths() == v);
    }

    /** The sizes of every famous number added so far (for Mirror world). */
    Set<Long> famousValues() {
        return famousBothSigns;
    }

    List<Category> categories() {
        return list;
    }
}
