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

    /** Collects the lines and highlighted digits while an explainer runs. */
    final class Steps {
        private final List<String> lines = new ArrayList<>();
        private final TreeSet<Integer> marked = new TreeSet<>();   // sorted, no repeats

        /** Adds one step. Returns this, so calls can be chained: out.line(...).mark(3). */
        public Steps line(String text) {
            lines.add(text);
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

        List<String> lines() {
            return List.copyOf(lines);
        }

        List<Integer> marked() {
            return List.copyOf(marked);
        }
    }
}
