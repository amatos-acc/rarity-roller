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
            "3.14", "-0.01", "777,777.77", "1,000,000.00", "0.00", "-273.15", "123,456.78");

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
            for (int i : why.marked()) {
                assertTrue(i >= 0 && i < RollFacts.of(Roll.parse(c.example())).len(), c.id() + " marks digit " + i);
            }
        }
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

    /** How many categories still use the plain fallback (the build order brings this to 0). */
    @Test
    void reportFallbackCount() {
        long left = Categories.ALL.stream().filter(c -> c.explainer() == Why.digits()).count();
        System.out.println("Categories still on the fallback explainer: " + left + " of " + Categories.ALL.size());
        assertTrue(left <= Categories.ALL.size());
    }

    private static Category byId(String id) {
        return Categories.ALL.stream().filter(c -> c.id().equals(id)).findFirst().orElseThrow();
    }
}
