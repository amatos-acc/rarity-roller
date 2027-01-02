package com.alexander.roller.rarity;

import java.util.ArrayList;
import java.util.List;
import java.util.TreeSet;

/**
 * Writes the steps that show why a roll fits a category (or doesn't). An explainer only
 * shows facts, such as the digit sum or the prime factors; whether the roll belongs is
 * decided by the category's rule, which {@link Category#explain} adds as the last line.
 *
 * <p>It is a functional interface (one method), so an explainer can be a lambda:
 * {@code (f, out) -> out.line("The digits add up to " + f.sum())}. The shared ones live in
 * {@link Why}.
 */
@FunctionalInterface
public interface Explainer {

    void explain(RollFacts f, Steps out);

    /**
     * This explainer, then another one: {@code Why.ends(1).then(Why.runs())}. A default
     * method gives every Explainer this ability, lambdas included.
     */
    default Explainer then(Explainer next) {
        return (f, out) -> {
            explain(f, out);
            next.explain(f, out);
        };
    }

    /** Collects the lines and highlighted digits while an explainer runs. */
    final class Steps {
        private final List<String> lines = new ArrayList<>();
        private final TreeSet<Integer> marked = new TreeSet<>();   // sorted, no repeats
        private final TreeSet<Integer> other = new TreeSet<>();    // the second colour

        /**
         * Adds one step. Returns this, so calls can be chained: out.line(...).mark(3).
         * A line that is already there is skipped, so chained explainers don't repeat
         * themselves.
         */
        public Steps line(String text) {
            if (!lines.contains(text)) lines.add(text);
            return this;
        }

        /** Highlights digit i (0 is the first digit). */
        public Steps mark(int i) {
            marked.add(i);
            return this;
        }

        /** Highlights digits from (included) to to (not included). */
        public Steps markRange(int from, int to) {
            for (int i = from; i < to; i++) marked.add(i);
            return this;
        }

        /**
         * Highlights digits from (included) to to (not included) in the second colour, for
         * rules that compare two parts: the first half against the second, the whole part
         * against the decimals.
         */
        public Steps markOther(int from, int to) {
            for (int i = from; i < to; i++) other.add(i);
            return this;
        }

        List<String> lines() {
            return List.copyOf(lines);
        }

        /**
         * The highlighted digits. If every digit is highlighted in one colour, none are:
         * lighting up the whole number points at nothing.
         */
        List<Integer> marked(int digitCount) {
            if (other.isEmpty() && marked.size() >= digitCount) return List.of();
            return List.copyOf(marked);
        }

        List<Integer> other() {
            return List.copyOf(other);
        }

        /**
         * Every digit the rule looks at, in either colour, even when that is all of them. The
         * Why? box shows nothing highlighted in that case (see marked), but near misses still
         * need to know that every digit counts.
         */
        java.util.Set<Integer> lookedAt() {
            java.util.Set<Integer> all = new TreeSet<>(marked);
            all.addAll(other);
            return all;
        }
    }
}
