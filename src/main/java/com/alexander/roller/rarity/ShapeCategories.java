package com.alexander.roller.rarity;

import java.util.List;
import java.util.StringJoiner;

import static com.alexander.roller.rarity.Theme.SHAPES;

/**
 * Shapes (added 2026-12-31): how the digits look. Holes are the closed loops in a digit
 * (0, 6 and 9 have one, 8 has two; 4 is drawn open), segments are the bars a digital
 * clock lights for each digit (1 uses 2, 8 uses all 7), and upside down a 6 becomes a 9.
 * Loopy and Upside down, older categories, moved here from Digit patterns (see Categories).
 */
final class ShapeCategories {

    private ShapeCategories() {
    }

    /** Holes in each digit 0 to 9. */
    private static final int[] HOLES = {1, 0, 0, 0, 0, 0, 1, 0, 2, 1};
    /** Segments a seven-segment display lights for each digit 0 to 9. */
    private static final int[] SEGMENTS = {6, 2, 5, 5, 4, 5, 6, 3, 7, 6};

    static void addTo(CategoryList list) {
        list.add(SHAPES, "holey-cents", "Hole-y cents", "Both decimals have a hole: 0, 6, 8 or 9, like .06 or .89", "4,217.89",
                f -> HOLES[f.tenths()] > 0 && HOLES[f.hundredthsDigit()] > 0).explain(Why.decimals());
        list.add(SHAPES, "spectacles", "Spectacles", "Has 88 in it, like a pair of glasses", "31,882.40",
                f -> f.contains("88")).explain(Why.contains("88"));
        list.add(SHAPES, "holey", "Holey", "At least 8 holes in all (0, 6 and 9 have one, 8 has two)", "806,986.60",
                f -> total(f, HOLES) >= 8).explain(holes());
        list.add(SHAPES, "hole-in-one", "Hole in one", "Exactly one hole in the whole number (0, 6 and 9 have one, 8 has two)", "1,234,571.50",
                f -> total(f, HOLES) == 1).explain(holes());
        list.add(SHAPES, "full-of-holes", "Full of holes", "At least 12 holes in all (0, 6 and 9 have one, 8 has two)", "1,886,098.86",
                f -> total(f, HOLES) >= 12).explain(holes());
        list.add(SHAPES, "black-hole", "Black hole", "At least 15 holes in all (0, 6 and 9 have one, 8 has two)", "888,888.88",
                f -> total(f, HOLES) >= 15).explain(holes());
        list.add(SHAPES, "vegas-strip", "Vegas strip", "On a digital clock the digits light 55 segments or more in all (8 lights all 7)",
                "1,888,988.88", f -> total(f, SEGMENTS) >= 55).explain(segments());
        list.add(SHAPES, "power-saver", "Power saver", "Seven digits or more, lighting 18 segments or fewer on a digital clock (1 lights 2, 7 lights 3)",
                "11,171.11", f -> f.len() >= 7 && total(f, SEGMENTS) <= 18).explain(segments());
        list.add(SHAPES, "lit-up", "Lit up", "No 1, 4 or 7: every digit lights 5 or more segments on a digital clock", "835,926.03",
                f -> f.count(1) + f.count(4) + f.count(7) == 0).explain(Why.counts(1, 4, 7));
        list.add(SHAPES, "no-holes", "No holes", "No digit has a hole: only 1, 2, 3, 4, 5 and 7", "1,435,227.31",
                f -> total(f, HOLES) == 0).explain(holes());
        list.add(SHAPES, "flippable", "Flippable", "Only 0, 1, 6, 8 and 9: every digit is still a digit upside down", "1,906,186.01",
                f -> only(f, "01689")).explain(only("01689"));
        list.add(SHAPES, "all-curves", "All curves", "Only the curvy digits 0, 3, 6, 8 and 9", "389,063.98",
                f -> only(f, "03689")).explain(only("03689"));
        list.add(SHAPES, "dim-display", "Dim display", "On a digital clock the digits light 23 segments or fewer in all (1 lights 2, 7 lights 3)",
                "1,171,711.17", f -> total(f, SEGMENTS) <= 23).explain(segments());
        list.add(SHAPES, "neon-sign", "Neon sign", "On a digital clock the digits light 52 segments or more in all (8 lights all 7)",
                "1,868,098.80", f -> total(f, SEGMENTS) >= 52).explain(segments());
        list.add(SHAPES, "calculator-words", "Calculator words",
                "Has 7738, 3045 or 5508 in it, which read BELL, ShOE and BOSS on an upside-down calculator", "1,277,380.15",
                f -> f.contains("7738") || f.contains("3045") || f.contains("5508")).explain(Why.contains("7738", "3045", "5508"));
        list.add(SHAPES, "straight-lines", "Straight lines", "Only the straight digits 1, 4 and 7", "1,474,171.47",
                f -> only(f, "147")).explain(only("147"));
        list.add(SHAPES, "calculator-hello", "Calculator hello", "Has 07734 in it, which reads hELLO on an upside-down calculator",
                "1,207,734.15", f -> f.contains("07734")).explain(Why.contains("07734"));
        list.add(SHAPES, "flip-proof", "Flip-proof", "Only 0, 1 and 8, which look the same upside down", "1,081,018.10",
                f -> only(f, "018")).explain(only("018"));
        list.add(SHAPES, "stick-figure", "Stick figure", "Only 1s and 7s", "1,717,711.17", f -> only(f, "17")).explain(only("17"));
        list.add(SHAPES, "loop-de-loop", "Loop-de-loop", "Only 0s and 8s", "80,808.00", f -> only(f, "08")).explain(only("08"));
        list.add(SHAPES, "looking-glass", "Looking glass", "Five digits or more, only 0, 1 and 8, reading the same both ways, like 1,088.01",
                "1,088.01", f -> f.whole() >= 100 && only(f, "018") && f.digits().contentEquals(new StringBuilder(f.digits()).reverse()))
                .explain(only("018"));
    }

    /** Adds up a value per digit (holes or segments). */
    private static int total(RollFacts f, int[] perDigit) {
        int sum = 0;
        for (int i = 0; i < f.len(); i++) sum += perDigit[f.digit(i)];
        return sum;
    }

    /** True if every digit is one of these. */
    private static boolean only(RollFacts f, String allowed) {
        for (int i = 0; i < f.len(); i++) if (allowed.indexOf('0' + f.digit(i)) < 0) return false;
        return true;
    }

    /**
     * Holes, with the working: every digit that has one, and how many it adds:
     * "8 (2) + 0 (1) + 6 (1) = 4 holes". Those digits are highlighted.
     */
    private static Explainer holes() {
        return (f, out) -> {
            StringJoiner j = new StringJoiner(" + ");
            for (int i = 0; i < f.len(); i++) {
                if (HOLES[f.digit(i)] > 0) {
                    j.add(f.digit(i) + " (" + HOLES[f.digit(i)] + ")");
                    out.mark(i);
                }
            }
            int total = total(f, HOLES);
            out.has(total + " hole" + (total == 1 ? "" : "s"));
            out.line(total == 0 ? "None of its digits has a hole (only 0, 6 and 9 have one, and 8 has two), so 0 holes."
                    : "Digits with holes (0, 6 and 9 have one, 8 has two): " + j + " = " + total + " hole" + (total == 1 ? "" : "s") + ".");
        };
    }

    /** Segments, with the working: "1 (2) + 8 (7) + 8 (7) ... = 57 segments". */
    private static Explainer segments() {
        return (f, out) -> {
            StringJoiner j = new StringJoiner(" + ");
            for (int i = 0; i < f.len(); i++) j.add(f.digit(i) + " (" + SEGMENTS[f.digit(i)] + ")");
            out.has(total(f, SEGMENTS) + " segments" + (f.len() < 7 ? " (" + Why.digitWords(f.len()) + ")" : ""));
            out.line("Segments each digit lights on a digital clock: " + j + " = " + total(f, SEGMENTS) + " segments.");
        };
    }

    /** Only some digits allowed: the ones that aren't are highlighted and named. */
    private static Explainer only(String allowed) {
        return (f, out) -> {
            String from = String.join(", ", allowed.split(""));
            out.need("only " + Why.list(List.of(allowed.split(""))).replace(" and ", " or "));
            java.util.Set<Integer> bad = new java.util.LinkedHashSet<>();   // each wrong digit once, in order
            for (int i = 0; i < f.len(); i++) {
                if (allowed.indexOf('0' + f.digit(i)) < 0) {
                    out.mark(i);
                    bad.add(f.digit(i));
                }
            }
            List<String> names = bad.stream().map(String::valueOf).toList();
            String not = names.size() <= 1 ? String.join("", names)
                    : String.join(", ", names.subList(0, names.size() - 1)) + " or " + names.get(names.size() - 1);
            out.has(bad.isEmpty() ? "all from " + from : "a " + String.join(", a ", names).replaceAll(", a ([^,]*)$", " and a $1"));
            out.line(bad.isEmpty() ? "Its digits " + Why.spaced(f) + " are all from " + from + "."
                    : "Its digits " + Why.spaced(f) + " aren't all from " + from + ": not " + not + " (highlighted).");
        };
    }
}
