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
 *
 * <p>Each helper returns a {@link Draft}, so a definition can say how it is explained:
 * {@code list.add(...).explain(Why.digitSum());}. The records themselves are made at the
 * end, in {@link #categories()}, once every draft has its explainer.
 */
final class CategoryList {

    /** A category still being set up. Its explainer starts as the plain fallback. */
    static final class Draft {
        private final Theme theme;
        private final String id, name, description, example;
        private final boolean signAware;
        private final Predicate<RollFacts> rule;
        private Explainer explainer;

        private Draft(Theme theme, String id, String name, String description, String example, boolean signAware,
                      Predicate<RollFacts> rule, Explainer explainer) {
            this.theme = theme;
            this.id = id;
            this.name = name;
            this.description = description;
            this.example = example;
            this.signAware = signAware;
            this.rule = rule;
            this.explainer = explainer;
        }

        /** Sets how this category explains itself. Returns this draft. */
        Draft explain(Explainer explainer) {
            this.explainer = explainer;
            return this;
        }

        private Category build() {
            return new Category(id, theme, name, description, example, signAware, rule, explainer);
        }
    }

    private final List<Draft> drafts = new ArrayList<>();
    private final Set<Long> famousBothSigns = new HashSet<>();

    private Draft draft(Theme theme, String id, String name, String description, String example, boolean signAware,
                        Predicate<RollFacts> rule, Explainer explainer) {
        Draft d = new Draft(theme, id, name, description, example, signAware, rule, explainer);
        drafts.add(d);
        return d;
    }

    /** A category whose rule ignores the sign. */
    Draft add(Theme theme, String id, String name, String description, String example, Predicate<RollFacts> rule) {
        return draft(theme, id, name, description, example, false, rule, Why.digits());
    }

    /** A category whose rule depends on the sign. */
    Draft addSigned(Theme theme, String id, String name, String description, String example,
                    Predicate<RollFacts> rule) {
        return draft(theme, id, name, description, example, true, rule, Why.digits());
    }

    /** A whole number (.00) that belongs to the given set. */
    Draft whole(Theme theme, String id, String name, String description, String example, BitSet set) {
        return add(theme, id, name, description, example, f -> f.isWhole() && set.get((int) f.whole()))
                .explain(Why.inSet(Why.Source.WHOLE_NUMBER, set));
    }

    /** Any one of several exact values, positive or negative, in any theme (not counted as famous). */
    Draft exactly(Theme theme, String id, String name, String description, String example, String... values) {
        Set<Long> set = new HashSet<>();
        for (String value : values) set.add(Math.abs(Category.parse(value)));
        return add(theme, id, name, description, example, f -> set.contains(f.abs())).explain(Why.exactly());
    }

    /** Exactly one value, positive or negative: e.g. 3.14 or -3.14. */
    Draft famous(String id, String name, String description, String value) {
        long v = Math.abs(Category.parse(value));
        famousBothSigns.add(v);
        return add(FAMOUS, id, name, description, value, f -> f.abs() == v).explain(Why.exactly());
    }

    /** Any one of several values, positive or negative: e.g. 212.00 °F or 100.00 °C. */
    Draft famousAny(String id, String name, String description, String example, String... values) {
        Set<Long> set = new HashSet<>();
        for (String value : values) set.add(Math.abs(Category.parse(value)));
        famousBothSigns.addAll(set);
        return add(FAMOUS, id, name, description, example, f -> set.contains(f.abs())).explain(Why.exactly());
    }

    /** Exactly one signed value: e.g. only -273.15. */
    Draft famousSigned(String id, String name, String description, String value) {
        long v = Category.parse(value);
        return addSigned(FAMOUS, id, name, description, value, f -> f.hundredths() == v).explain(Why.exactlySigned());
    }

    /** The sizes of every famous number added so far (for Mirror world). */
    Set<Long> famousValues() {
        return famousBothSigns;
    }

    /** The finished categories, in the order they were added. */
    List<Category> categories() {
        return drafts.stream().map(Draft::build).toList();
    }
}
