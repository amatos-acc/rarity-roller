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
        private String needs;   // what the rule needs, when the explainer can't tell (see needs)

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

        /**
         * Says in a few words what the rule needs, like "8+ holes", for the scorecard at the
         * top of the Why? panel. Only needed when the explainer can't tell by itself: Why.count
         * knows it counts 9s, but only the rule knows that four are needed.
         */
        Draft needs(String text) {
            this.needs = text;
            return this;
        }

        private Category build() {
            // The need is written after the explainer runs, so it wins over the explainer's own.
            String need = needs;
            Explainer full = need == null ? explainer : explainer.then((f, out) -> out.need(need));
            return new Category(id, theme, name, description, example, signAware, rule, full);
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
        return add(theme, id, name, description, example, f -> set.contains(f.abs())).explain(Why.exactly())
                .needs(oneOf(values));
    }

    /** "exactly 3.14", "3.14 or 2.72", "one of 7, 11, 12 ... (9 numbers)", either sign. */
    private static String oneOf(String... values) {
        List<String> all = new ArrayList<>();
        for (String v : values) all.add(v.startsWith("-") ? v.substring(1) : v);
        String shown = all.size() == 1 ? "exactly " + all.get(0)
                : all.size() <= 6 ? Why.list(all).replace(" and ", " or ")
                : "one of " + String.join(", ", all.subList(0, 5)) + " … (" + all.size() + " numbers)";
        return shown + ", either sign";
    }

    /** Exactly one value, positive or negative: e.g. 3.14 or -3.14. */
    Draft famous(String id, String name, String description, String value) {
        long v = Math.abs(Category.parse(value));
        famousBothSigns.add(v);
        return add(FAMOUS, id, name, description, value, f -> f.abs() == v).explain(Why.exactly()).needs(oneOf(value));
    }

    /** Any one of several values, positive or negative: e.g. 212.00 °F or 100.00 °C. */
    Draft famousAny(String id, String name, String description, String example, String... values) {
        Set<Long> set = new HashSet<>();
        for (String value : values) set.add(Math.abs(Category.parse(value)));
        famousBothSigns.addAll(set);
        return add(FAMOUS, id, name, description, example, f -> set.contains(f.abs())).explain(Why.exactly())
                .needs(oneOf(values));
    }

    /** Exactly one signed value: e.g. only -273.15. */
    Draft famousSigned(String id, String name, String description, String value) {
        long v = Category.parse(value);
        return addSigned(FAMOUS, id, name, description, value, f -> f.hundredths() == v).explain(Why.exactlySigned())
                .needs("exactly " + value);
    }

    /** The sizes of every famous number added so far (for Mirror world). */
    Set<Long> famousValues() {
        return famousBothSigns;
    }

    /**
     * The finished categories, in the order they were added. A category that hasn't said what
     * it needs gets its short need from category-needs.tsv (id, tab, need), so the scorecard
     * at the top of its Why? panel reads "Needs 8+ holes · has 10 holes".
     */
    List<Category> categories() {
        java.util.Map<String, String> written = NEEDS.get();
        for (Draft d : drafts) if (d.needs == null && written.containsKey(d.id)) d.needs = written.get(d.id);
        return drafts.stream().map(Draft::build).toList();
    }

    /** category-needs.tsv, read once: each line is an id, a tab, and what that category needs. */
    private static final java.util.function.Supplier<java.util.Map<String, String>> NEEDS = () -> {
        java.util.Map<String, String> map = new java.util.HashMap<>();
        try (var in = CategoryList.class.getResourceAsStream("/category-needs.tsv")) {
            if (in == null) return map;
            for (String line : new String(in.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8).split("\n")) {
                if (line.isBlank() || line.startsWith("#")) continue;
                String[] parts = line.split("\t", 2);
                if (parts.length == 2) map.put(parts[0].trim(), parts[1].trim());
            }
        } catch (java.io.IOException e) {
            throw new java.io.UncheckedIOException(e);
        }
        return map;
    };
}
