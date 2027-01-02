package com.alexander.roller.rarity;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;

import com.alexander.roller.roll.Roll;

/** Every category can say why a number does, or doesn't, belong to it. */
class ExplainTest {

    /** Numbers to try when a category needs a number it doesn't match. */
    private static final List<String> OTHERS = List.of("28,173.55", "60.00", "-987,654.31", "0.37", "500,000.00",
            "3.14", "-0.01", "777,777.77", "1,000,000.00", "0.00", "-273.15", "123,456.78",
            "1,123,443.21", "-1,000,000.00", "2,000,000.00");

    private static Explanation explain(Category c, String number) {
        return c.explain(RollFacts.of(Roll.parse(number)));
    }

    @Test
    void everyCategoryExplainsItsOwnExample() {
        for (Category c : Categories.ALL) {
            Explanation why = explain(c, c.example());
            assertTrue(why.matches(), c.id() + " should match its own example " + c.example());
            assertFalse(why.steps().isEmpty(), c.id() + " has no steps");
            assertEquals(c.description(), why.rule(), c.id());
            int len = RollFacts.of(Roll.parse(c.example())).len();
            for (int i : why.marked()) assertTrue(i >= 0 && i < len, c.id() + " marks digit " + i);
            for (int i : why.other()) assertTrue(i >= 0 && i < len, c.id() + " marks digit " + i + " (second colour)");
            // Each step says which digits it is about, and together they cover every highlight.
            assertEquals(why.steps().size(), why.stepMarks().size(), c.id());
            java.util.Set<Integer> pointed = new java.util.HashSet<>();
            why.stepMarks().forEach(pointed::addAll);
            assertTrue(pointed.containsAll(why.marked()) && pointed.containsAll(why.other()), c.id());
            for (List<Integer> group : why.more()) {
                for (int i : group) assertTrue(i >= 0 && i < len, c.id() + " marks digit " + i + " (extra colour)");
                assertTrue(pointed.containsAll(group), c.id());
            }
        }
    }

    @Test
    void groupsGetTheirOwnColours() {
        // 1,214,428.30: the thousands group 214, the ones group 428 and the cents 30.
        Explanation parts = explain(byId("double-group"), "1,214,428.30");
        assertEquals(List.of(1, 2, 3), parts.marked());
        assertEquals(List.of(4, 5, 6), parts.other());
        assertEquals(List.of(List.of(7, 8)), parts.more());
        // Four pairs, four colours: 82 | 37 | 64 | 19.
        Explanation pairs = explain(byId("ten-pairs"), "823,764.19");
        assertEquals(List.of(0, 1), pairs.marked());
        assertEquals(List.of(2, 3), pairs.other());
        assertEquals(List.of(List.of(4, 5), List.of(6, 7)), pairs.more());
    }

    @Test
    void theWorkingIsWrittenOut() {
        assertTrue(explain(byId("holey"), "806,986.60").steps().contains(
                "Digits with holes (0, 6 and 9 have one, 8 has two): 8 (2) + 0 (1) + 6 (1) + 9 (1) + 8 (2) + 6 (1) + 6 (1) + 0 (1) = 10 holes."));
        assertTrue(explain(byId("amicable"), "284.00").steps().contains("Added up: 1 + 2 + 4 + 71 + 142 = 220, which is less than 284."));
        assertTrue(explain(byId("square-opener"), "58,000.00").steps().contains("58 isn't a square (7 × 7 = 49, 8 × 8 = 64)."));
        assertTrue(explain(byId("prime-total"), "1,393.00").steps().contains("16 is not prime (16 = 2 × 8)."));
        assertTrue(explain(byId("copycat"), "1,234.12").steps().contains("First half: 1 2 3 (1 + 2 + 3 = 6)."));
    }

    @Test
    void countsReadAsEnglish() {
        for (Category c : Categories.ALL) {
            for (String number : List.of(c.example(), "1,000.00", "1,111,111.11", "19.00", "-7.03")) {
                for (String step : explain(c, number).steps()) {
                    assertFalse(step.matches(".*\\b(one|1) (digits|different primes)\\b.*"), c.id() + ": " + step);
                    assertFalse(step.matches(".*\\bcome one\\b.*"), c.id() + ": " + step);
                    assertFalse(step.matches(".*\\b9 (digits|\\ds)\\b.*"), c.id() + ": " + step);
                }
            }
        }
    }

    @Test
    void everyCategorySaysWhatItNeedsAndWhatTheNumberHas() {
        List<String> noNeed = new ArrayList<>();
        for (Category c : Categories.ALL) {
            Explanation why = explain(c, c.example());
            if (why.need() == null || why.need().isBlank()) noNeed.add(c.id());
        }
        assertEquals(List.of(), noNeed, "categories with no need (add them to category-needs.tsv)");
        Explanation holes = explain(byId("holey"), "806,986.60");
        assertEquals("8+ holes", holes.need());
        assertEquals("10 holes", holes.has());
        Explanation words = explain(byId("calculator-words"), "1,277,380.15");
        assertEquals("7738, 3045 or 5508 in the digits", words.need());
        assertEquals("7738 from the 3rd digit", words.has());
        // A whole-number rule settles on the decimals before doing any maths.
        assertEquals("decimals .62, not a whole number", explain(byId("prime-time"), "1,353,953.62").has());
    }

    @Test
    void theNeedsFileOnlyNamesRealCategories() throws Exception {
        java.util.Set<String> ids = new java.util.HashSet<>();
        for (Category c : Categories.ALL) ids.add(c.id());
        try (var in = getClass().getResourceAsStream("/category-needs.tsv")) {
            for (String line : new String(in.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8).split("\n")) {
                if (line.isBlank() || line.startsWith("#")) continue;
                assertTrue(ids.contains(line.split("\t")[0]), "category-needs.tsv names an unknown category: " + line);
            }
        }
    }

    @Test
    void eachStepPointsAtItsOwnDigits() {
        // 1,277,380.15 → digits 1 2 7 7 3 8 0 1 5. Step 1 lists them (no marks); step 2 finds
        // 7738 at the 3rd digit; steps 3 and 4 find no 3045 and no 5508.
        Explanation why = explain(byId("calculator-words"), "1,277,380.15");
        assertEquals(List.of(List.of(), List.of(2, 3, 4, 5), List.of(), List.of()), why.stepMarks());
    }

    @Test
    void everyCategoryExplainsANumberItMisses() {
        List<String> neverMissed = new ArrayList<>();
        for (Category c : Categories.ALL) {
            String miss = OTHERS.stream().filter(x -> !c.matches(RollFacts.of(Roll.parse(x)))).findFirst().orElse(null);
            if (miss == null) {
                neverMissed.add(c.id());
                continue;
            }
            Explanation why = explain(c, miss);
            assertFalse(why.matches(), c.id() + " on " + miss);
            assertFalse(why.steps().isEmpty(), c.id() + " has no steps for " + miss);
        }
        assertEquals(List.of(), neverMissed, "every category misses at least one of the test numbers");
    }

    @Test
    void theVerdictComesFromTheRule() {
        Category deepThought = byId("deep-thought");   // digits add up to exactly 42
        assertTrue(explain(deepThought, "696,348.06").matches());
        assertFalse(explain(deepThought, "696,348.05").matches());
    }

    @Test
    void helpersGiveSensibleDefaults() {
        assertEquals(List.of("Ignoring the sign, the number is exactly 3.14."), explain(byId("pi"), "-3.14").steps());
        Explanation whole = explain(byId("three-way-split"), "1,001.00");   // a whole(...) category
        assertEquals(List.of(0, 1, 2, 3), whole.marked());                  // the digits 1 0 0 1, not the .00
    }

    @Test
    void highlightsPointAtSomething() {
        // Lucky ticket: the two halves it compares, one colour each.
        Explanation ticket = explain(byId("lucky-ticket"), "208,535.52");
        assertEquals(List.of(0, 1, 2, 3), ticket.marked());
        assertEquals(List.of(4, 5, 6, 7), ticket.other());
        // On a nine-digit roll it leaves the first digit out and compares the last eight.
        Explanation big = explain(byId("lucky-ticket"), "1,123,443.21");
        assertTrue(big.matches());
        assertTrue(big.steps().get(0).contains("the first digit, 1, is left out"), big.steps().get(0));
        assertEquals(List.of(1, 2, 3, 4), big.marked());
        assertEquals(List.of(5, 6, 7, 8), big.other());
        assertTrue(explain(byId("climbing-pairs"), "1,141,542.69").steps().contains("Read in pairs: 14 | 15 | 42 | 69."));
        // Point bridge: only the two digits beside the point.
        Explanation bridge = explain(byId("point-bridge"), "-318,909.99");
        assertEquals(List.of(5), bridge.marked());
        assertEquals(List.of(6), bridge.other());
        // Seven days reads every digit at once, so nothing is highlighted.
        Explanation seven = explain(byId("divisible-by-7"), "-318,909.99");
        assertTrue(seven.marked().isEmpty() && seven.other().isEmpty());
    }

    /** Every category has its own explainer: a new category without one fails here. */
    @Test
    void noCategoryUsesTheFallback() {
        List<String> left = Categories.ALL.stream().filter(c -> c.explainer() == Why.digits()).map(Category::id).toList();
        assertEquals(List.of(), left, "these categories need .explain(...)");
    }

    private static Category byId(String id) {
        return Categories.ALL.stream().filter(c -> c.id().equals(id)).findFirst().orElseThrow();
    }
}
