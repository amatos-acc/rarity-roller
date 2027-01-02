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
        // Colours three and up, for rules with more than two groups (comma groups, pairs, runs).
        private final java.util.TreeMap<Integer, TreeSet<Integer>> more = new java.util.TreeMap<>();
        // The digits each step points at, in either colour. Explainers mark the digits, then
        // write the step that talks about them, so a mark waits (pending) for the next step.
        // Marks left over at the end belong to the last step.
        private final List<TreeSet<Integer>> stepMarks = new ArrayList<>();
        private final TreeSet<Integer> pending = new TreeSet<>();
        // The one-line scorecard at the top of the Why? panel: what the rule needs and what this
        // number has, like "8+ holes" and "10 holes". The last one written wins.
        private String need, has;
        private boolean hasLocked;   // a deciding fact, like "not a whole number", that later steps mustn't replace

        /**
         * Adds one step, which points at the digits marked since the last step. Returns this,
         * so calls can be chained.
         * A line that is already there is skipped, so chained explainers don't repeat
         * themselves.
         */
        public Steps line(String text) {
            int at = lines.indexOf(text);
            if (at < 0) {
                lines.add(text);
                stepMarks.add(new TreeSet<>());
                at = lines.size() - 1;
            }
            stepMarks.get(at).addAll(pending);
            pending.clear();
            return this;
        }

        /** Notes that the next step points at digit i. */
        private void point(int i) {
            pending.add(i);
        }

        /** Highlights digit i (0 is the first digit). */
        public Steps mark(int i) {
            marked.add(i);
            point(i);
            return this;
        }

        /** Highlights digits from (included) to to (not included). */
        public Steps markRange(int from, int to) {
            for (int i = from; i < to; i++) mark(i);
            return this;
        }

        /**
         * Highlights digits from (included) to to (not included) in the second colour, for
         * rules that compare two parts: the first half against the second, the whole part
         * against the decimals.
         */
        public Steps markOther(int from, int to) {
            for (int i = from; i < to; i++) {
                other.add(i);
                point(i);
            }
            return this;
        }

        /**
         * Highlights digits from (included) to to (not included) in colour g: 0 is the first
         * colour (like markRange), 1 the second (like markOther), 2 and up the extra ones. The
         * page has six colours and wraps round after that.
         */
        public Steps markGroup(int g, int from, int to) {
            if (g == 0) return markRange(from, to);
            if (g == 1) return markOther(from, to);
            for (int i = from; i < to; i++) {
                more.computeIfAbsent(g, k -> new TreeSet<>()).add(i);
                point(i);
            }
            return this;
        }

        /** What the rule needs, in a few words: "8+ holes", "2357 in the digits". */
        public Steps need(String text) {
            need = text;
            return this;
        }

        /** What this number has, in a few words: "10 holes", "no 2357". */
        public Steps has(String text) {
            if (!hasLocked) has = text;
            return this;
        }

        /**
         * Says what this number has and keeps it, whatever later steps say: "decimals .62, not
         * a whole number" settles a whole-number rule before any maths is done.
         */
        public Steps hasFinally(String text) {
            has(text);
            hasLocked = true;
            return this;
        }

        /** Copies the scorecard from steps worked out on the side (see Why.Source.read). */
        void takeScorecard(Steps other) {
            if (other.need != null) need(other.need);
            if (other.has != null) {
                if (other.hasLocked) hasFinally(other.has); else has(other.has);
            }
        }

        String need() {
            return need;
        }

        String has() {
            return has;
        }

        List<String> lines() {
            return List.copyOf(lines);
        }

        /**
         * The highlighted digits. If every digit is highlighted in one colour, none are:
         * lighting up the whole number points at nothing.
         */
        List<Integer> marked(int digitCount) {
            if (other.isEmpty() && more.isEmpty() && marked.size() >= digitCount) return List.of();
            return List.copyOf(marked);
        }

        List<Integer> other() {
            return List.copyOf(other);
        }

        /** The digits in colours three and up: more().get(0) is colour three, and so on. */
        List<List<Integer>> more() {
            if (more.isEmpty()) return List.of();
            List<List<Integer>> out = new ArrayList<>();
            for (int g = 2; g <= more.lastKey(); g++) out.add(List.copyOf(more.getOrDefault(g, new TreeSet<>())));
            return out;
        }

        /** The digits each step points at, one list per step (empty when a step marks none). */
        List<List<Integer>> stepMarks() {
            if (!pending.isEmpty() && !stepMarks.isEmpty()) stepMarks.get(stepMarks.size() - 1).addAll(pending);
            pending.clear();
            return stepMarks.stream().map(s -> (List<Integer>) List.copyOf(s)).toList();
        }

        /**
         * Every digit the rule looks at, in either colour, even when that is all of them. The
         * Why? box shows nothing highlighted in that case (see marked), but near misses still
         * need to know that every digit counts.
         */
        java.util.Set<Integer> lookedAt() {
            java.util.Set<Integer> all = new TreeSet<>(marked);
            all.addAll(other);
            more.values().forEach(all::addAll);
            return all;
        }
    }
}
