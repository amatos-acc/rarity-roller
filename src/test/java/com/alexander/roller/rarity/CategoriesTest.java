package com.alexander.roller.rarity;

import static org.junit.jupiter.api.Assertions.*;

import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;

import org.junit.jupiter.api.Test;

import com.alexander.roller.roll.Roll;

class CategoriesTest {

    private static final List<Category> ALL = Categories.ALL;

    private static RollFacts facts(String value) {
        return RollFacts.of(new Roll(Category.parse(value)));
    }

    private static Category byId(String id) {
        return ALL.stream().filter(c -> c.id().equals(id)).findFirst().orElseThrow();
    }

    private static boolean is(String id, String value) {
        return byId(id).matches(facts(value));
    }

    @Test
    void idsAreUnique() {
        Set<String> seen = new HashSet<>();
        for (Category c : ALL) assertTrue(seen.add(c.id()), "duplicate id " + c.id());
    }

    @Test
    void everyExampleMatchesItsCategory() {
        for (Category c : ALL) {
            assertTrue(c.matches(facts(c.example())), c.id() + " should match its example " + c.example());
        }
    }

    @Test
    void rulesMarkedSignFreeReallyIgnoreTheSign() {
        // The odds calculator relies on this to count each size once.
        Random random = new Random(7);
        for (int i = 0; i < 20_000; i++) {
            long v = random.nextLong(1, Roll.MAX + 1);
            RollFacts pos = RollFacts.of(new Roll(v));
            RollFacts neg = RollFacts.of(new Roll(-v));
            for (Category c : ALL) {
                if (!c.signAware()) assertEquals(c.matches(pos), c.matches(neg), c.id() + " at " + v);
            }
        }
    }

    @Test
    void palindromeChecksEveryDigit() {
        assertTrue(is("palindrome", "1,233.21"));   // 123321
        assertFalse(is("palindrome", "1,234.21"));  // 123421 reversed is 124321
        assertFalse(is("palindrome", "12,321.00")); // the decimals count: 1232100
    }

    @Test
    void mirrorDecimalReversesTheLastTwoDigits() {
        assertTrue(is("mirror-decimal", "512.21"));
        assertFalse(is("mirror-decimal", "512.15"));
        assertTrue(is("decimal-echo", "4,512.12"));
    }

    @Test
    void signCategories() {
        assertTrue(is("below-zero", "-0.01"));
        assertFalse(is("below-zero", "0.00"));
        assertFalse(is("sunny-side", "0.00"));
        assertTrue(is("absolute-zero", "0.00"));
        assertTrue(is("just-below-zero", "-0.99"));
        assertFalse(is("just-below-zero", "-1.00"));
        assertTrue(is("crossover", "-40.00"));
        assertFalse(is("crossover", "40.00"));
        assertTrue(is("mirror-world", "-3.14"));
        assertFalse(is("mirror-world", "3.14"));
    }

    @Test
    void digitRunsAndCounts() {
        assertTrue(is("hat-trick", "4,555.12"));
        assertFalse(is("four-of-a-kind", "4,555.12"));
        assertTrue(is("moonshot", "123,456.78"));
        assertTrue(is("liftoff", "987,654.32"));
        assertTrue(is("all-7s", "777,777.77"));
        assertFalse(is("all-7s", "777,777.00"));
        assertTrue(is("whole-sevens", "777,777.00"));
        assertTrue(is("jackpot", "777,017.73"));
        assertFalse(is("jackpot", "777,017.03"));
    }

    @Test
    void mathSetsNeedAWholeNumber() {
        assertTrue(is("prime-time", "7,919.00"));
        assertFalse(is("prime-time", "7,919.01"));
        assertFalse(is("prime-time", "7,917.00"));
        assertTrue(is("perfect-square", "-1,024.00"));
        assertTrue(is("fibonacci", "832,040.00"));
        assertTrue(is("taxicab", "1,729.00"));
        assertTrue(is("amicable", "220.00"));
        assertTrue(is("perfect-number", "8,128.00"));
    }

    @Test
    void newRelicAndFabledCategories() {
        assertTrue(is("split-square", "297.00"));     // 297² = 88,209 → 88 + 209
        assertTrue(is("split-square", "-45.00"));
        assertFalse(is("split-square", "100.00"));    // 100² = 10|000: right part is 0
        assertFalse(is("split-square", "45.01"));
        assertTrue(is("cube-root", "-27.03"));
        assertFalse(is("cube-root", "27.30"));
        assertTrue(is("times-table", "-12.34"));      // 3 × 4
        assertFalse(is("times-table", "0.05"));       // 0 × 5 doesn't count
        assertTrue(is("power-play", "512.29"));       // 2⁹
        assertFalse(is("power-play", "0.03"));
        assertTrue(is("sum-squared", "81.00"));       // (8 + 1)² = 81
        assertFalse(is("sum-squared", "0.00"));
        assertTrue(is("sum-equals-product", "-11.24"));  // 1+1+2+4 = 8 = 1×1×2×4
        assertFalse(is("sum-equals-product", "0.22"));   // digits 0, 2, 2: the leading 0 makes the product 0
    }
}
