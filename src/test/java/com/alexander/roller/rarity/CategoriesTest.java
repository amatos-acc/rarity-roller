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

    @Test
    void digitPatternBatchOne() {
        assertTrue(is("full-house", "333,184.48"));
        assertFalse(is("full-house", "333,184.12"));      // a triple but no separate double
        assertTrue(is("two-pair", "811,911.97"));
        assertFalse(is("two-pair", "811,912.97"));        // only one double
        assertTrue(is("return-trip", "970,835.97"));
        assertFalse(is("return-trip", "970,835.79"));     // ends reversed: that's not the same pair
        assertTrue(is("best-for-last", "3.14"));          // 4 beats 3 and 1
        assertFalse(is("best-for-last", "3.13"));         // a tie isn't bigger
        assertTrue(is("neighbors", "32,123.45"));
        assertFalse(is("neighbors", "32,123.44"));        // 4 to 4 is a gap of 0
        assertTrue(is("picture-frame", "7,999.97"));
        assertFalse(is("picture-frame", "7,777.77"));     // the frame must differ from the middle
        assertTrue(is("half-and-half", "666,655.55"));
        assertFalse(is("half-and-half", "666,555.55"));   // 3 + 5 digits isn't half and half
        assertTrue(is("plateau", "23,799.10"));
        assertFalse(is("plateau", "23,789.10"));          // a sharp peak, no flat top
        assertTrue(is("bowl", "41,000.49"));
        assertTrue(is("mirror-nines", "8,490.51"));       // 8+1, 4+5, 9+0
        assertFalse(is("mirror-nines", "8,490.52"));
        assertTrue(is("hidden-staircase", "415,569.71")); // 4 _ 5 _ 6 _ 7
        assertTrue(is("three-peat", "780,380.80"));       // 80 three times
        assertFalse(is("three-peat", "777,777.77"));      // a double doesn't count as a pair of different digits
    }

    @Test
    void mathBatchTwo() {
        assertTrue(is("stacked-up", "4,851.98"));         // 1 + 2 + ... + 98
        assertFalse(is("stacked-up", "4,851.97"));
        assertTrue(is("prime-position", "29.10"));       // 29 is the 10th prime
        assertFalse(is("prime-position", "29.09"));
        assertTrue(is("emirp", "107.00"));               // 701 is prime too
        assertFalse(is("emirp", "101.00"));              // a palindrome: backwards it's the same prime
        assertTrue(is("smith-number", "666.00"));
        assertFalse(is("smith-number", "7.00"));         // primes don't count
        assertTrue(is("pythagorean", "12.05"));          // 144 + 25 = 169
        assertFalse(is("pythagorean", "12.06"));
        assertTrue(is("automorphic", "890,625.00"));
        assertFalse(is("automorphic", "890,624.00"));
        assertTrue(is("factorion", "145.00"));           // 1! + 4! + 5!
        assertTrue(is("keith-number", "197.00"));
        assertFalse(is("keith-number", "198.00"));
        assertTrue(is("odyssey", "837,799.00"));         // 524 Collatz steps
        assertTrue(is("hidden-fibonacci", "35,245.78")); // 3,524,578
        assertTrue(is("strangers", "3.14"));
        assertFalse(is("strangers", "6.14"));            // both even
        assertFalse(is("prime-power", "6.00"));          // 2 × 3: two different primes
        assertEquals(12, NumberSets.where(NumberSets::isAutomorphic).cardinality()); // up to 2,000,000: the 12th is 890,625
        assertEquals(4, NumberSets.where(NumberSets::isFactorion).cardinality()); // 1, 2, 145, 40,585
    }

    @Test
    void decimalBatchThree() {
        assertTrue(is("calendar-date", "229.00"));       // Feb 29 counts (leap years)
        assertFalse(is("calendar-date", "230.00"));      // Feb 30 doesn't
        assertFalse(is("calendar-date", "1,301.00"));    // no 13th month
        assertTrue(is("timestamp", "2,359.59"));         // 23:59:59
        assertFalse(is("timestamp", "2,400.00"));        // no hour 24
        assertFalse(is("timestamp", "1,260.00"));        // no minute 60
        assertTrue(is("clock-time", "3.14"));            // 3:14
        assertFalse(is("clock-time", "13.14"));          // past 12 o'clock
        assertTrue(is("holiday", "-1,031.13"));          // Halloween, either sign
        assertFalse(is("holiday", "122,500.00"));        // the whole part must be exactly 1,225
        assertTrue(is("make-a-hundred", "1.99"));
        assertFalse(is("make-a-hundred", "100.00"));     // 100 + 0 needs decimals
        assertTrue(is("tiny-cube", "4.64"));
        assertFalse(is("tiny-cube", "5.25"));            // 5³ = 125 doesn't fit in two decimals
        assertTrue(is("hidden-change", "4,712.47"));
        assertFalse(is("hidden-change", "4,712.12"));    // 12 only appears in the last two digits
        assertTrue(is("digit-product", "112,243.48"));
        assertFalse(is("digit-product", "1,000.00"));    // a product of 0 doesn't count
        assertTrue(is("change-due", "4,563.37"));
        assertTrue(is("price-tag", "-19.99"));
    }

    @Test
    void famousBatchFour() {
        assertTrue(is("moon-landing", "719,690.44"));
        assertTrue(is("moonshot", "234,567.89"));          // the older Moonshot is a different category
        assertTrue(is("munchhausen", "-534,350.82"));
        assertTrue(is("status-code", "418.62"));
        assertTrue(is("status-code", "404.00"));           // also Error 404: a number may fit several categories
        assertTrue(is("open-port", "22.00"));              // also Catch-22
        assertTrue(is("catch-22", "22.84"));
        assertTrue(is("meme-numbers", "69,420.99"));
        assertTrue(is("meme-numbers", "9,001.00"));
        assertTrue(is("meme-numbers", "21.00"));           // 9 + 10
        assertTrue(is("open-port", "21.00"));              // also a Meme number
        assertTrue(is("open-port", "23.00"));
        assertTrue(is("six-seven", "-67.67"));
        assertFalse(is("meme-numbers", "67.00"));          // 67 has its own category
        assertTrue(is("tree-fiddy", "-3.50"));
        assertTrue(is("anime-numbers", "845.12"));         // Attack on Titan
        assertTrue(is("anime-numbers", "-151.00"));        // the original Pokédex
        assertFalse(is("anime-numbers", "2,001.00"));      // that's Pop culture
        assertTrue(is("anime-numbers", "28.00"));          // also a Month length and a Perfect number: that's fine
        assertTrue(is("anime-numbers", "7.77"));
        assertTrue(is("anime-numbers", "9,001.00"));       // also a Meme number
        assertTrue(is("meme-numbers", "9,001.00"));
        assertTrue(is("pop-culture", "66.66"));            // also Route 66
        assertTrue(is("route-66", "66.66"));
        assertTrue(is("golden-slice", "51,618.23"));
        assertTrue(is("jenny", "-86,753.09"));
        assertTrue(is("jennys-number", "86,753.09"));      // the exact number is also a slice
        assertTrue(is("meme-numbers", "1,337.00"));        // also Leet
        assertTrue(is("history-book", "1,969.20"));        // also Moon landing
        assertTrue(is("pop-culture", "2,187.50"));
        assertTrue(is("platform-nine-three-quarters", "9.75"));
        assertFalse(is("platform-nine-three-quarters", "9.74"));
        assertFalse(is("meme-numbers", "9,000.00"));
        assertTrue(is("room-temperature", "25.00"));
        assertFalse(is("room-temperature", "-21.50"));     // positive only
        assertFalse(is("fever", "104.01"));
        assertTrue(is("atomic-mass", "-40.08"));
        assertFalse(is("atomic-mass", "40.09"));
    }

    @Test
    void divisibilityBatchFive() {
        assertTrue(is("tenfold", "876,304.80"));            // 87,630,480 = 2,520 × 34,774
        assertFalse(is("tenfold", "876,304.81"));
        assertTrue(is("one-left-over", "650,160.01"));
        assertFalse(is("one-left-over", "650,160.00"));
        assertTrue(is("sunzis-puzzle", "0.23"));            // 23: the answer to Sunzi's original puzzle
        assertFalse(is("sunzis-puzzle", "0.24"));
        assertTrue(is("reverse-multiple", "98.01"));        // 9,801 = 9 × 1,089
        assertFalse(is("reverse-multiple", "1.21"));        // a palindrome is only 1 × itself
        assertTrue(is("zuckerman", "1,111.95"));
        assertFalse(is("zuckerman", "1,101.95"));           // a 0 makes the product 0
        assertTrue(is("digit-divisor", "1.28"));            // 128 divides by 1, 2 and 8
        assertFalse(is("digit-divisor", "1.29"));
        assertTrue(is("cyclic", "-1,428.57"));
    }

    @Test
    void roundNumberBatchSix() {
        assertTrue(is("close-to-a-grand", "999.00"));       // 1.00 below 1,000
        assertTrue(is("close-to-a-grand", "-4,001.00"));
        assertFalse(is("close-to-a-grand", "4,000.00"));    // exactly round doesn't count
        assertFalse(is("close-to-a-grand", "4,001.01"));    // more than 1.00 away
        assertFalse(is("close-to-a-grand", "0.50"));        // 0 isn't a round thousand
        assertTrue(is("round-gross", "288.00"));
        assertFalse(is("round-gross", "288.01"));
        assertTrue(is("dozenal-dream", "20,736.00"));
        assertTrue(is("roman-letter", "-50.00"));           // L
        assertFalse(is("roman-letter", "2.00"));            // II takes two letters
        assertTrue(is("round-with-change", "90.74"));
        assertFalse(is("round-with-change", "6,000.00"));   // no change
        assertFalse(is("round-with-change", "6,100.38"));   // two non-zero digits in the whole part
        assertTrue(is("fair-share", "333,333.33"));         // a million split 3 ways
        assertTrue(is("fair-share", "166,666.67"));         // 6 ways, rounded up
        assertFalse(is("fair-share", "333,333.34"));
    }

    @Test
    void gamesTheme() {
        assertTrue(is("seven-out", "1.34"));
        assertFalse(is("seven-out", "1.70"));               // 0 isn't a die face
        assertTrue(is("dice-only", "3.14"));
        assertFalse(is("dice-only", "3.17"));
        assertTrue(is("lottery-ticket", "341,310.30"));
        assertFalse(is("lottery-ticket", "341,310.34"));    // 34 twice
        assertFalse(is("lottery-ticket", "501,310.30"));    // 50 is past 49
        assertTrue(is("domino", "-0.66"));
        assertFalse(is("domino", "0.67"));
        assertTrue(is("under-par", "-18.00"));
        assertFalse(is("under-par", "18.00"));              // over par
        assertFalse(is("under-par", "-19.00"));
        assertTrue(is("2800-club", "2,899.99"));
        assertTrue(is("grandmaster", "2,899.99"));          // also a grandmaster
        assertFalse(is("2800-club", "2,900.00"));
        assertTrue(is("world-record", "-9.58"));
        assertTrue(is("century-break", "147.99"));          // the maximum break
        assertFalse(is("century-break", "148.00"));
        assertTrue(is("chess-expert", "2,199.99"));
        assertFalse(is("chess-expert", "2,200.00"));
        assertTrue(is("ability-score", "-3.50"));
        assertFalse(is("ability-score", "19.00"));
        assertFalse(is("piece-values", "7.00"));
        assertTrue(is("property-price", "350.00"));
        assertFalse(is("property-price", "340.00"));
    }

    @Test
    void scienceTheme() {
        assertTrue(is("blood-pressure", "120.80"));         // 120/80
        assertFalse(is("blood-pressure", "120.95"));        // 95 is past 90
        assertTrue(is("mach-number", "-1,029.00"));         // Mach 3
        assertFalse(is("mach-number", "1,029.01"));
        assertTrue(is("death-zone", "8,848.99"));
        assertFalse(is("death-zone", "8,849.00"));          // higher than Everest
        assertFalse(is("death-zone", "-8,500.00"));         // positive only
        assertTrue(is("twilight-zone", "-999.99"));
        assertTrue(is("midnight-zone", "-1,000.00"));       // the zones don't overlap
        assertFalse(is("twilight-zone", "-1,000.00"));
        assertFalse(is("abyss", "4,500.00"));               // negative only
        assertTrue(is("doubling-time", "98,421.00"));
        assertTrue(is("molar-mass", "-180.16"));
        assertFalse(is("molar-mass", "180.17"));
        assertTrue(is("sky-clock", "365.26"));
        assertFalse(is("element-number", "119.00"));        // no element 119 yet
    }

    @Test
    void missedIdeas() {
        assertTrue(is("scrambled-staircase", "102,354.76"));  // 0 to 7 shuffled
        assertFalse(is("scrambled-staircase", "102,354.86")); // 0 to 8 with 7 missing
        assertTrue(is("upside-down", "69.69"));
        assertTrue(is("upside-down", "-88.88"));      
        assertFalse(is("upside-down", "66.66"));              // turns into 99.99
        assertFalse(is("upside-down", "8.28"));               // 2 can't be turned
        assertTrue(is("ten-pairs", "555,555.55"));
        assertFalse(is("ten-pairs", "823,764.10"));
        assertTrue(is("near-square", "99.50"));               // 100 - 1
        assertFalse(is("near-square", "100.50"));             // a square itself
        assertTrue(is("divisible-by-99", "990.00"));
        assertTrue(is("movie-phone-number", "-55,512.34"));
        assertFalse(is("movie-phone-number", "555,123.40"));  // eight digits
        assertTrue(is("ph-scale", "14.00"));
        assertFalse(is("ph-scale", "14.01"));
        assertFalse(is("ph-scale", "-7.00"));                 // positive only
        assertTrue(is("piano-key", "261.63"));                // middle C
        assertTrue(is("earth-facts", "-6,371.00"));
    }

    @Test
    void tierFillers() {
        assertTrue(is("stubborn", "698,892.49"));             // 8 rounds
        assertFalse(is("stubborn", "123.45"));                // 120, then 0: 2 rounds
        assertTrue(is("circle-area", "12.57"));               // radius 2
        assertTrue(is("circle-area", "-28.27"));              // radius 3
        assertFalse(is("circle-area", "12.56"));
        assertTrue(is("prime-stack", "1,060.00"));            // the first 25 primes
        assertFalse(is("prime-stack", "1,061.00"));
        assertTrue(is("hex-letters", "48,879.00"));           // BEEF
        assertFalse(is("hex-letters", "48,880.00"));          // BEF0
        assertTrue(is("loopy", "98,890.80"));
        assertTrue(is("loopy", "6.08"));
        assertFalse(is("loopy", "98,890.81"));
        assertTrue(is("pair-steps", "122,436.48"));           // +12
        assertTrue(is("pair-steps", "484,032.24"));           // -8
        assertFalse(is("pair-steps", "555,555.55"));          // a step of 0 doesn't count
        assertTrue(is("square-tiles", "256,481.09"));
        assertFalse(is("square-tiles", "256,481.10"));
        assertTrue(is("2048-tile", "120,483.75"));
        assertTrue(is("knight-dialer", "167,616.06"));
        assertFalse(is("knight-dialer", "167,616.05"));       // 6 to 5 isn't a knight move
        assertTrue(is("banknote", "-100.99"));
        assertFalse(is("banknote", "3.00"));
        assertTrue(is("metronome", "120.35"));
        assertFalse(is("metronome", "121.00"));
        assertTrue(is("radio-dial", "101.10"));
        assertTrue(is("radio-dial", "1,170.00"));
        assertFalse(is("radio-dial", "101.20"));              // FM stations end in an odd tenth
        assertFalse(is("radio-dial", "-101.10"));             // positive only
        assertTrue(is("kelvin", "293.15"));
        assertFalse(is("kelvin", "-293.15"));
        assertFalse(is("kelvin", "172.15"));                  // colder than -100 °C
        assertTrue(is("milestone-birthday", "21.68"));
        assertTrue(is("lost-numbers", "15.40"));
    }

    @Test
    void tierFillersTwo() {
        assertTrue(is("cruising-altitude", "10,668.00"));
        assertFalse(is("cruising-altitude", "-10,668.00"));   // positive only
        assertTrue(is("low-earth-orbit", "408.00"));
        assertFalse(is("low-earth-orbit", "2,000.01"));
        assertTrue(is("golf-course", "7,200.50"));
        assertTrue(is("lava", "1,150.25"));
        assertFalse(is("lava", "699.99"));
        assertTrue(is("sunlight-zone", "-50.00"));
        assertFalse(is("sunlight-zone", "-200.00"));          // twilight zone starts here
        assertFalse(is("sunlight-zone", "50.00"));
        assertTrue(is("earth-temperature", "-89.20"));
        assertTrue(is("earth-temperature", "56.70"));
        assertFalse(is("earth-temperature", "-89.21"));
        assertTrue(is("first-primes", "212,357.03"));
        assertTrue(is("square-start", "514,916.92"));
        assertTrue(is("times-table-chart", "132.07"));        // 11 × 12
        assertFalse(is("times-table-chart", "13.00"));        // prime, bigger than 12
        assertTrue(is("three-six-nine", "96,993.69"));
        assertFalse(is("three-six-nine", "96,993.60"));
    }

    @Test
    void tierFillersThree() {
        assertTrue(is("bc-year", "-753.40"));
        assertFalse(is("bc-year", "753.40"));                 // AD
        assertFalse(is("bc-year", "-3,001.00"));
        assertTrue(is("middle-ages", "1,066.30"));
        assertFalse(is("middle-ages", "1,501.00"));
        assertTrue(is("guitar-range", "82.41"));              // low E
        assertFalse(is("guitar-range", "82.40"));
        assertTrue(is("supertall", "828.00"));                // Burj Khalifa
        assertFalse(is("supertall", "299.99"));
        assertTrue(is("human-height", "175.26"));
        assertFalse(is("human-height", "-175.26"));
        assertTrue(is("gauss-sum", "505,065.03"));
        assertTrue(is("daily-calories", "2,000.00"));
        assertFalse(is("daily-calories", "3,000.01"));
        assertTrue(is("spin-speed", "1,670.00"));             // at the equator
        assertFalse(is("spin-speed", "-12.00"));              // positive only
    }

    @Test
    void obviousIdeas() {
        assertTrue(is("fizzbuzz", "1,234.65"));               // 123,465 = 15 × 8,231
        assertFalse(is("fizzbuzz", "1,234.60"));              // divisible by 5 but not 3
        assertTrue(is("ascii-letter", "65.00"));              // A
        assertTrue(is("ascii-letter", "-122.99"));            // z
        assertFalse(is("ascii-letter", "91.00"));             // [ is not a letter
        assertTrue(is("java-max-int", "821,474.81"));
        assertTrue(is("screen-resolution", "1,080.46"));
        assertTrue(is("status-code", "418.62"));              // moved to Computers
        assertEquals(Theme.COMPUTERS, Categories.ALL.stream().filter(c -> c.id().equals("open-port")).findFirst().orElseThrow().theme());
        assertTrue(is("round-five", "6,385.00"));
        assertFalse(is("round-five", "6,385.01"));
        assertTrue(is("roulette", "0.40"));
        assertFalse(is("roulette", "37.00"));
        assertTrue(is("angle", "360.99"));
        assertTrue(is("time-units", "365.52"));
        assertTrue(is("unit-conversion", "2.54"));
        assertTrue(is("unit-conversion", "-28.35"));
        assertTrue(is("boiling-point", "100.00"));            // °C
        assertTrue(is("boiling-point", "212.00"));            // °F
        assertTrue(is("mirror-world", "-100.00"));
    }

    @Test
    void similarIdeas() {
        assertTrue(is("slot-machine", "17,773.20"));
        assertTrue(is("beast-inside", "258,666.64"));
        assertTrue(is("round-trip", "351,083.51"));
        assertFalse(is("round-trip", "353.53"));              // 353 at both ends, but only five digits
        assertTrue(is("six-of-a-kind", "262,223.22"));
        assertTrue(is("repdigit-floor", "8,888.91"));
        assertFalse(is("repdigit-floor", "8.91"));            // one digit isn't enough
        assertTrue(is("repeat-floor", "-845,845.92"));
        assertTrue(is("repeat-floor", "1,212.07"));
        assertFalse(is("repeat-floor", "84,584.59"));         // odd length can't split in two
        assertFalse(is("repeat-floor", "44.10"));             // two digits is too short
        assertFalse(is("repeat-floor", "845,854.92"));
        assertTrue(is("few-bits", "4,736.93"));
        assertFalse(is("few-bits", "4,737.93"));              // four 1s
        assertTrue(is("circumference", "6.28"));
        assertTrue(is("binary-palindrome", "9.00"));          // 1001
        assertFalse(is("binary-palindrome", "10.00"));        // 1010
        assertTrue(is("power-of-two-floor", "65,536.48"));
        assertTrue(is("factorial-floor", "5,040.17"));
        assertTrue(is("fibonacci-start", "211,235.69"));
        assertTrue(is("golden-cut", "-1,236,040.51"));      // within 50 of 1,236,067.98
        assertTrue(is("rough-estimate", "120,000.00"));
        assertFalse(is("rough-estimate", "100,000.00"));      // one digit before the zeros
        assertFalse(is("rough-estimate", "123,400.00"));      // four digits
        assertTrue(is("round-twenty-five", "680,825.00"));
        assertTrue(is("olympic-year", "1,908.26"));
        assertFalse(is("olympic-year", "1,916.00"));          // cancelled
        assertTrue(is("month-days", "31.07"));
        assertTrue(is("oven-temperature", "350.00"));
        assertTrue(is("water-marks", "-0.50"));
        assertTrue(is("dice-shapes", "20.45"));
        assertTrue(is("perfect-score", "147.44"));
        assertTrue(is("rubiks-slice", "184,325.20"));
    }

    @Test
    void evenStepFillers() {
        assertTrue(is("quarter-past", "4,812.75"));
        assertTrue(is("almost-whole", "1,206.97"));
        assertTrue(is("just-past", "730.03"));
        assertTrue(is("seven-cents", "5,281.07"));
        assertTrue(is("tip-jar", "42.15"));
        assertTrue(is("charm-price", "19.49"));
        assertTrue(is("nickel-or-dime", "3,400.10"));
        assertTrue(is("golden-cents", "6,180.62"));
        assertTrue(is("sixteen-bit", "-32,768.00"));
        assertFalse(is("sixteen-bit", "-32,768.01"));      // one cent too far
        assertTrue(is("sixteen-bit", "32,767.99"));
        assertFalse(is("sixteen-bit", "32,768.00"));
        assertTrue(is("everest-climb", "29,032.00"));
        assertFalse(is("everest-climb", "-5.00"));         // positive only
        assertTrue(is("ocean-floor", "-35,876.00"));
        assertTrue(is("moon-orbit", "363,300.00"));
        assertTrue(is("marathon-run", "42,195.00"));
        assertTrue(is("halfway-there", "1,019,999.00"));
        assertTrue(is("three-cubed", "999.00"));
        assertTrue(is("three-sevens", "70,717.25"));
        assertFalse(is("three-sevens", "77,717.25"));      // four 7s
        assertTrue(is("barely-there", "0.02"));
        assertTrue(is("almost-maxed", "989,999.98"));
        assertTrue(is("counting-finish", "17.65"));
        assertTrue(is("bookend-sevens", "7,312.07"));
        assertTrue(is("steep-downhill", "976,532.10"));
        assertFalse(is("steep-downhill", "976,532.21"));   // 2 then 1 then 2 goes back up
        assertTrue(is("steep-uphill", "13,456.89"));
        assertFalse(is("steep-uphill", "13,446.89"));      // 4 then 4 is not bigger
        assertTrue(is("divisible-by-37", "1,110.00"));
        assertTrue(is("divisible-by-42", "4,200.42"));
        assertTrue(is("divisible-by-64", "6,400.64"));
        assertTrue(is("fifty-mark", "12,350.71"));
        assertTrue(is("twin-prime-floor", "43.99"));
        assertFalse(is("twin-prime-floor", "23.00"));      // 21 and 25 are not prime
        assertTrue(is("constant-digits", "1,414.21"));
        assertTrue(is("constant-digits", "2.71"));
        assertFalse(is("constant-digits", "3.15"));
        assertTrue(is("golden-powers", "4.24"));
        assertTrue(is("sum-of-cubes", "-3,025.00"));
        assertTrue(is("prime-cube", "1,331.00"));
        assertFalse(is("prime-cube", "1,000.00"));         // 10 is not prime
    }

    @Test
    void evenStepFillersTwo() {
        assertTrue(is("one-two-three", "3,217.45"));
        assertTrue(is("thirty", "9,966.00"));
        assertTrue(is("lucky-ticket", "123,443.21"));
        assertFalse(is("lucky-ticket", "12,344.32"));        // only seven digits
        assertTrue(is("quarter-mark", "4,175.62"));
        assertTrue(is("score-mark", "-1,940.33"));
        assertTrue(is("high-cents", "312.98"));
        assertFalse(is("high-cents", "312.97"));
        assertTrue(is("double-start", "44,190.27"));
        assertTrue(is("odd-but-one", "7,953.18"));
        assertFalse(is("odd-but-one", "7,953.19"));          // no even digit at all
        assertTrue(is("four-alike", "5,152.55"));
        assertTrue(is("five-alike", "22,322.12"));
        assertTrue(is("three-zeros", "40,201.07"));
        assertFalse(is("three-zeros", "40,001.07"));         // four 0s
        assertTrue(is("scattered-triples", "313,737.17"));
        assertTrue(is("hundred-mark", "8,300.41"));
        assertTrue(is("five-hundred-mark", "3,500.19"));
        assertTrue(is("thousand-mark", "27,000.64"));
        assertTrue(is("blackjack-digits", "9,840.00"));
        assertTrue(is("nine-one-one", "4,911.20"));
        assertTrue(is("every-day", "13,650.42"));
        assertTrue(is("full-circle", "1,360.25"));
        assertTrue(is("twenty-four-seven", "2,470.15"));
        assertTrue(is("not-found", "1,404.50"));
        assertTrue(is("answer-cents", "1,970.42"));
        assertTrue(is("unlucky-cents", "613.13"));
        assertTrue(is("piano-range", "27.50"));
        assertFalse(is("piano-range", "27.49"));
        assertTrue(is("hadal-zone", "-10,935.00"));
        assertFalse(is("hadal-zone", "-5,999.99"));          // that's the abyss
        assertTrue(is("minute-of-the-day", "1,439.99"));
        assertTrue(is("three-divisors", "49.30"));
        assertFalse(is("three-divisors", "36.30"));          // 6 is not prime
        assertTrue(is("tetrahedral-floor", "35.80"));
        assertTrue(is("byte-sized", "-255.40"));
        assertTrue(is("bowling-score", "300.99"));
        assertFalse(is("bowling-score", "-187.25"));         // positive only
        assertTrue(is("day-of-the-year", "366.00"));
        assertFalse(is("day-of-the-year", "0.50"));
        assertTrue(is("darts-visit", "180.00"));
        assertTrue(is("liquid-water", "212.00"));
        assertTrue(is("palindromic-prime-floor", "131.77"));
        assertFalse(is("palindromic-prime-floor", "121.77")); // 121 = 11 × 11
        assertTrue(is("lucas-floor", "47.19"));
        assertTrue(is("mersenne-floor", "127.50"));
        assertTrue(is("catalan-floor", "132.42"));
        assertTrue(is("power-of-three-floor", "729.05"));
        assertTrue(is("power-of-ten-floor", "1,000.37"));
        assertTrue(is("power-of-ten-floor", "1.99"));
    }

    @Test
    void evenStepFillersThree() {
        assertTrue(is("even-sum", "1,234.00"));
        assertFalse(is("even-sum", "1,234.01"));
        assertTrue(is("top-heavy", "8,401.25"));
        assertTrue(is("leap-year", "2,000.50"));
        assertFalse(is("leap-year", "1,900.50"));          // a century not divisible by 400
        assertTrue(is("three-pairs", "112,233.45"));
        assertTrue(is("dozen-mark", "1,440.75"));
        assertTrue(is("four-flavors", "1,212.34"));
        assertTrue(is("round-sum", "4,321.73"));
        assertTrue(is("sudoku-row", "918,273.64"));
        assertFalse(is("sudoku-row", "918,273.60"));        // has a 0
        assertTrue(is("two-cubes", "1,729.00"));
        assertTrue(is("four-nines", "9,199.95"));
        assertTrue(is("turns-mark", "720.15"));
        assertTrue(is("years-mark", "730.50"));
        assertTrue(is("four-zeros", "100,200.31"));
        assertFalse(is("four-zeros", "100,200.03"));        // five 0s
        assertTrue(is("fifty-five", "99,997.93"));
        assertTrue(is("whole-weeks", "4,914.00"));
        assertFalse(is("whole-weeks", "4,914.01"));
        assertTrue(is("whole-nines", "8,118.00"));
        assertTrue(is("starts-with-123", "123,908.41"));
        assertTrue(is("daily-steps", "7,500.00"));
        assertTrue(is("whole-hours", "1,440.00"));
        assertTrue(is("fourteener", "14,505.00"));
        assertTrue(is("golf-hole", "425.30"));
        assertTrue(is("near-cube", "28.40"));
        assertTrue(is("near-cube", "999,999.99"));        // 100³ - 1
        assertTrue(is("digit-sum-ten", "2,035.00"));
        assertTrue(is("only-one-two-three", "3,212.13"));
        assertTrue(is("mains-voltage", "230.00"));
        assertTrue(is("piano-keys", "88.00"));
        assertTrue(is("two-quads", "111,133.33"));
        assertTrue(is("whole-years", "1,095.00"));
        assertTrue(is("full-turns", "1,080.00"));
        assertTrue(is("count-to-five", "512,345.08"));
        assertTrue(is("pool-ball", "8.25"));
        assertTrue(is("dartboard", "50.99"));
        assertTrue(is("mirror-time", "7.07"));
        assertTrue(is("mirror-time", "23.23"));
        assertTrue(is("small-prime", "97.00"));
        assertTrue(is("square-root-cents", "2.24"));
        assertTrue(is("hidden-fifth-power", "2.43"));
        assertTrue(is("hidden-lucas", "1.23"));
        assertTrue(is("physics-constants", "6.63"));
        assertTrue(is("deep-constants", "1.30"));
        assertTrue(is("track-race", "10,000.00"));
        assertTrue(is("imperial-units", "63,360.00"));
        assertTrue(is("modem-speed", "56,000.00"));
        assertTrue(is("holiday-date", "10.31"));
        assertTrue(is("hidden-power-of-three", "7.29"));
        assertTrue(is("hidden-factorial", "50.40"));
        assertTrue(is("mersenne-number", "524,287.00"));
        assertTrue(is("frame-rate", "59.94"));
        assertTrue(is("us-money", "0.50"));
        assertTrue(is("powers-of-e", "54.60"));
        assertTrue(is("powers-of-pi", "31.01"));
        assertTrue(is("hidden-perfect", "335,503.36"));
        assertTrue(is("seconds-counts", "604,800.00"));
        assertTrue(is("sound-speeds", "1,234.80"));
        assertTrue(is("body-heat", "310.15"));
        assertTrue(is("moon-facts", "1.62"));
        assertTrue(is("sun-facts", "696,340.00"));
        assertTrue(is("floppy-disk", "5.25"));
        assertTrue(is("integer-limits", "65,535.00"));
        assertTrue(is("roman-pair", "900.00"));
    }

    @Test
    void evenStepFillersFour() {
        assertTrue(is("digit-sum-eleven", "2,018.00"));
        assertTrue(is("digit-sum-fifteen", "5,550.00"));
        assertTrue(is("digit-sum-sixty-two", "789,995.96"));
        assertTrue(is("four-hundred-mark", "1,200.30"));
        assertTrue(is("hour-mark", "7,200.80"));
        assertTrue(is("mile-mark", "10,560.25"));
        assertFalse(is("mile-mark", "5,000.25"));
        assertTrue(is("count-down-five", "154,321.09"));
        assertTrue(is("hidden-sixth-power", "40.96"));
        assertFalse(is("hidden-sixth-power", "2.43"));     // 243 is 3⁵, not a 6th power
        assertTrue(is("hidden-pell", "1.69"));
        assertTrue(is("hidden-tribonacci", "2.74"));
        assertTrue(is("fraction-cents", "0.38"));          // 3/8 = 0.375
        assertTrue(is("fraction-cents", "0.67"));
        assertFalse(is("fraction-cents", "0.01"));
        assertTrue(is("times-table-answer", "56.00"));
        assertFalse(is("times-table-answer", "11.00"));    // 11 is not in the 10 × 10 table
        assertTrue(is("quarter-turns", "270.00"));
        assertTrue(is("ascii-capital", "90.00"));
        assertFalse(is("ascii-capital", "91.00"));
        assertTrue(is("http-status", "418.00"));
        assertTrue(is("famous-port", "27,017.00"));
    }

    @Test
    void eyeCatchers() {
        assertTrue(is("next-in-line", "245,246.18"));
        assertTrue(is("next-in-line", "-246,245.00"));
        assertFalse(is("next-in-line", "245,247.18"));
        assertTrue(is("shuffled-twin", "845,458.31"));
        assertFalse(is("shuffled-twin", "845,845.31"));      // same order is Repeat floor
        assertFalse(is("shuffled-twin", "845,459.31"));
        assertTrue(is("block-party", "444,777.21"));
        assertTrue(is("block-party", "-22,999.05"));
        assertFalse(is("block-party", "444,444.21"));        // needs two different digits
        assertTrue(is("ping-pong-floor", "454,545.12"));
        assertTrue(is("ping-pong-floor", "1,212.99"));
        assertFalse(is("ping-pong-floor", "454,546.12"));
        assertTrue(is("nines-tail", "45,999.20"));
        assertFalse(is("nines-tail", "999.20"));              // below 1,000
        assertTrue(is("ones-tail", "312,001.47"));
        assertFalse(is("ones-tail", "312,011.47"));
        assertTrue(is("zero-gap", "70,004.66"));
        assertTrue(is("zero-gap", "-1,009.00"));
        assertFalse(is("zero-gap", "70,000.66"));             // last digit can't be 0
        assertFalse(is("zero-gap", "70,104.66"));
        assertTrue(is("spot-the-difference", "777,707.77"));
        assertTrue(is("spot-the-difference", "1,111.21"));
        assertFalse(is("spot-the-difference", "777,700.77"));
        assertTrue(is("picket-fence", "717,273.74"));
        assertTrue(is("picket-fence", "-25,355.55"));         // 2 5 3 5 5 5 5: every second digit is 5
        assertFalse(is("picket-fence", "717,273.84"));
        assertTrue(is("three-tone", "455,454.35"));
        assertFalse(is("three-tone", "455,454.55"));          // only two digits: that's Two-tone
        assertFalse(is("three-tone", "455,454.36"));
    }

    @Test
    void themeGaps() {
        assertTrue(is("ten-mark", "4,180.37"));
        assertFalse(is("ten-mark", "4,181.30"));
        assertFalse(is("ten-mark", "0.50"));                   // the whole part must be 10 or more
        assertTrue(is("ten-thousand-mark", "340,000.57"));
        assertFalse(is("ten-thousand-mark", "341,000.57"));
        assertTrue(is("triple-eight", "218,882.40"));
        assertFalse(is("triple-eight", "218,828.80"));
        assertTrue(is("pi-inside", "52,314.07"));
        assertTrue(is("pi-inside", "3.14"));
        assertFalse(is("pi-inside", "3.41"));
        assertTrue(is("six-seven-inside", "1,267.40"));
        assertTrue(is("six-seven-inside", "5.67"));
        assertFalse(is("six-seven-inside", "6,076.00"));
        assertTrue(is("power-of-eleven", "1,331.62"));
        assertTrue(is("power-of-eleven", "-161,051.00"));
        assertFalse(is("power-of-eleven", "1.00"));            // 11 to the 0 isn't counted
        assertTrue(is("point-bridge", "4,512.29"));
        assertTrue(is("point-bridge", "0.07"));               // 0 . 0
        assertFalse(is("point-bridge", "4,512.92"));
    }

    /** Partners and doubles can be bigger than any roll; the tables used to stop at 1,000,000. */
    @Test
    void numberSetsLookPastTheEdge() {
        assertTrue(is("sophie-germain", "500,333.00"));        // 2 × 500,333 + 1 = 1,000,667, prime
        assertFalse(is("sophie-germain", "500,111.00"));       // prime, but 1,000,223 isn't
        assertTrue(is("amicable", "947,835.00"));              // its partner is 1,125,765
        assertTrue(is("amicable", "998,104.00"));              // its partner is 1,043,096
        assertFalse(is("amicable", "998,105.00"));
    }

    /** Since the range became ±5,000,000.00 (now ±2,000,000.00): rules that need eight digits also work on nine-digit rolls. */
    @Test
    void nineDigitRollsReadTheLastEight() {
        // Pair and half rules leave the millions digit out and read the last eight.
        assertTrue(is("lucky-ticket", "1,123,443.21"));        // 1+2+3+4 = 4+3+2+1
        assertFalse(is("lucky-ticket", "1,123,443.20"));
        assertTrue(is("climbing-pairs", "1,141,542.69"));      // 14|15|42|69
        assertTrue(is("falling-pairs", "1,664,022.07"));
        assertTrue(is("pair-steps", "1,122,436.48"));
        assertTrue(is("square-tiles", "1,256,481.09"));
        assertTrue(is("ten-pairs", "1,823,764.19"));
        assertTrue(is("stutter", "1,220,033.55"));
        assertTrue(is("lottery-ticket", "1,341,310.30"));
        assertTrue(is("split-personality", "1,153,146.80"));
        assertTrue(is("double-steps", "1,112,233.44"));
        // Order rules use all eight or nine digits.
        assertTrue(is("sudoku-row", "1,234,567.89"));          // 1 to 9, each once
        assertTrue(is("scrambled-staircase", "1,234,567.89"));
        assertFalse(is("scrambled-staircase", "1,345,678.90")); // 0 and 2 to 9: no 1, so not a run
        assertTrue(is("no-repeats", "1,234,567.80"));
        assertTrue(is("narrow-band", "423,232.24"));
        assertTrue(is("middle-run", "1,255,555.14"));
        // Comma groups: the last two.
        assertTrue(is("next-in-line", "1,245,246.18"));
        assertFalse(is("next-in-line", "1,245,247.18"));
        assertTrue(is("shuffled-twin", "1,845,458.31"));
    }

    @Test
    void sizesFollowTheNewRange() {
        assertTrue(is("six-figures", "482,019.55"));
        assertFalse(is("six-figures", "1,482,019.55"));       // seven figures
        assertFalse(is("six-figures", "82,019.55"));
        assertTrue(is("the-edge", "-2,000,000.00"));
        assertFalse(is("the-edge", "1,000,000.00"));
        assertTrue(is("final-step", "1,999,999.47"));
        assertFalse(is("final-step", "999,999.47"));
        assertTrue(is("high-roller", "1,000,000.00"));
        assertFalse(is("high-roller", "999,999.99"));
        assertTrue(is("bullseye", "-1,000,001.99"));
        assertFalse(is("bullseye", "1,000,002.01"));
    }

    /** Range Stage 4: categories for big rolls, and where each one stops. */
    @Test
    void wideRangeCategories() {
        assertTrue(is("double-group", "1,214,428.30"));
        assertFalse(is("double-group", "1,000,000.30"));       // 0 doubled is 0: no
        assertFalse(is("double-group", "14,028.30"));          // no full thousands group
        assertTrue(is("cents-squared", "1,018,144.12"));
        assertTrue(is("cents-squared", "1,018,016.04"));       // 16 is 04 squared
        assertTrue(is("ladder-groups", "1,345,987.10"));
        assertFalse(is("ladder-groups", "1,345,988.10"));
        assertTrue(is("climbing-trio", "1,234,567.89"));
        assertFalse(is("climbing-trio", "1,234,567.98"));
        assertTrue(is("block-steps", "1,222,333.44"));
        assertTrue(is("block-steps", "222,333.44"));
        assertTrue(is("block-steps", "333,222.11"));
        assertFalse(is("block-steps", "1,333,444.55"));        // the millions digit must step too
        assertTrue(is("cents-echoed", "1,425,142.42"));
        assertFalse(is("cents-echoed", "1,425,124.42"));
        assertTrue(is("low-notes", "1,102,231.20"));
        assertFalse(is("low-notes", "1,102,231.24"));
        assertTrue(is("near-a-million", "-1,000,004.99"));
        assertFalse(is("near-a-million", "1,000,000.00"));     // on it
        assertFalse(is("near-a-million", "1,000,005.01"));
        assertTrue(is("penny-from-a-million", "1,000,000.01"));
        assertTrue(is("penny-from-a-million", "1,999,999.99"));
        assertTrue(is("penny-from-a-million", "999,999.99"));  // 0.01 under 1,000,000
        assertFalse(is("penny-from-a-million", "1,000,000.02"));
        assertTrue(is("perfect-peak", "345,654.32"));          // eight digits
        assertFalse(is("perfect-peak", "1,234,567.89"));      // never falls
        assertTrue(is("odometer", "1,234,567.89"));
        assertTrue(is("odometer", "210,987.65"));             // down, 0 round to 9
        assertTrue(is("ping-pong-nine", "1,010,101.01"));
        assertFalse(is("ping-pong-nine", "373,737.37"));      // eight digits
        assertTrue(is("two-halves", "1,111,000.00"));          // four, then five
        assertTrue(is("two-halves", "1,111,100.00"));          // five, then four
        assertFalse(is("two-halves", "1,227,777.77"));
        assertTrue(is("famous-starts", "-1,414,213.56"));
    }

    @Test
    void shapesClockAndMusic() {
        // Shapes: holes (0, 6, 9 = one, 8 = two), segments, upside down
        assertTrue(is("holey", "806,986.60"));                 // 2+1+1+1+2+1+1+1 = 10 holes
        assertFalse(is("holey", "806,915.60"));                // only 7
        assertTrue(is("hole-in-one", "1,234,571.50"));
        assertFalse(is("hole-in-one", "1,234,571.60"));        // 6 and 0: two holes
        assertTrue(is("no-holes", "1,435,227.31"));
        assertTrue(is("dim-display", "1,171,711.17"));         // 1,1,7,1,7,1,1,1,7: 2+2+3+2+3+2+2+2+3 = 21 segments
        assertTrue(is("neon-sign", "1,868,098.80"));
        assertTrue(is("looking-glass", "1,088.01"));
        assertFalse(is("looking-glass", "18.81"));             // too short
        assertTrue(is("calculator-hello", "1,207,734.15"));
        // Clock and calendar: the whole part's last four digits
        assertTrue(is("twenty-four-hour-time", "1,231,845.07"));
        assertFalse(is("twenty-four-hour-time", "1,232,460.00")); // 24:60
        assertFalse(is("twenty-four-hour-time", "845.07"));    // fewer than four digits
        assertTrue(is("day-month-date", "403,112.58"));        // 31 December
        assertFalse(is("day-month-date", "403,104.58"));       // 31 April
        assertTrue(is("date-code", "1,240,229.00"));           // 2024-02-29
        assertFalse(is("date-code", "1,250,229.00"));          // 2025 isn't a leap year
        assertTrue(is("palindrome-time", "481,221.09"));
        assertTrue(is("midnight", "1,472,400.18"));
        assertTrue(is("time-zone", "5.30"));
        assertTrue(is("time-zone", "-3.30"));
        assertFalse(is("time-zone", "5.15"));
        assertTrue(is("week-and-day", "1,415.03"));
        assertFalse(is("week-and-day", "1,453.03"));           // no week 53
        // Music
        assertTrue(is("on-pitch", "261.63"));                  // middle C
        assertTrue(is("on-pitch", "27.50"));                   // the lowest key
        assertTrue(is("on-pitch", "4,186.01"));                // the highest key
        assertFalse(is("on-pitch", "261.62"));
        assertTrue(is("perfect-fifth", "66.44"));
        assertTrue(is("guitar-string", "82.41"));
        assertTrue(is("crescendo", "1,123,557.89"));
        assertFalse(is("crescendo", "1,123,557.80"));
        assertTrue(is("record-speed", "45.12"));
        assertFalse(is("record-speed", "-45.12"));
        assertTrue(is("full-scale", "1,726,453.08"));
        assertTrue(is("common-ground", "518,026.58"));          // both even
        assertTrue(is("common-ground", "528,061.58"));          // 528,061 = 29 × 18,209, and 58 = 2 × 29
        assertFalse(is("common-ground", "510,961.58"));         // Strangers
        assertFalse(is("common-ground", "0.58"));               // a whole part of 0 doesn't count
        // Older time and music categories moved into the new themes
        assertEquals(Theme.CLOCK, byId("calendar-date").theme());
        assertEquals(Theme.CLOCK, byId("every-day").theme());
        assertEquals(Theme.MUSIC, byId("piano-keys").theme());
        assertEquals(Theme.MUSIC, byId("concert-pitch").theme());
        assertEquals(Theme.SHAPES, byId("loopy").theme());
        assertEquals(Theme.SHAPES, byId("upside-down").theme());
        assertEquals(Theme.CLOCK, byId("leap-year").theme());
    }

    @Test
    void extremes() {
        assertTrue(is("twos-quartet", "1,222,042.18"));
        assertFalse(is("twos-quartet", "1,222,043.18"));       // only three 2s
        assertTrue(is("nines-quintet", "1,999,909.31"));
        assertFalse(is("nines-quintet", "1,999,809.31"));      // four 9s
        assertTrue(is("ultra-jackpot", "1,777,777.77"));
        assertTrue(is("ultra-jackpot", "-777,777.77"));
        assertFalse(is("ultra-jackpot", "1,777,777.71"));
        assertTrue(is("ghost-world", "2,000,000.00"));
        assertTrue(is("eight-straight", "1,111,111.15"));
        assertFalse(is("eight-straight", "1,111,111.55"));     // seven in a row
        assertTrue(is("four-pair", "1,223,355.77"));
        assertFalse(is("four-pair", "1,223,355.78"));
        assertTrue(is("triple-triples", "1,213,231.23"));
        assertTrue(is("pogo-stick", "18,192.90"));
        assertFalse(is("pogo-stick", "18,192.95"));            // 9 to 5 is only a jump of 4
        assertTrue(is("top-shelf", "98,989.89"));
        assertTrue(is("top-shelf", "989.89"));                 // five digits is enough
        assertFalse(is("top-shelf", "89.89"));                 // only four digits
        assertTrue(is("light-as-air", "-200,000.00"));
        assertFalse(is("light-as-air", "0.00"));
        assertTrue(is("full-of-holes", "1,886,098.86"));       // 0+2+2+1+1+1+2+2+1 = 12 holes
        assertTrue(is("black-hole", "888,888.88"));            // 16 holes
        assertTrue(is("vegas-strip", "1,888,988.88"));         // 57 segments
        assertTrue(is("power-saver", "11,171.11"));            // 15 segments
        assertFalse(is("power-saver", "1,117.11"));            // only six digits
    }

    @Test
    void moreExtremes() {
        assertTrue(is("nine-straight", "-1,111,111.11"));
        assertFalse(is("nine-straight", "1,111,111.12"));      // eight in a row
        assertTrue(is("full-climb", "1,234,567.89"));
        assertFalse(is("full-climb", "234,567.89"));           // only eight digits
        assertTrue(is("giant-hidden-palindrome", "1,234,321.09"));
        assertFalse(is("giant-hidden-palindrome", "1,234,421.09"));
        assertTrue(is("triple-runs", "1,112,223.33"));
        assertFalse(is("triple-runs", "1,112,223.34"));        // the last run is only two long
        assertTrue(is("four-peat", "1,272,727.27"));
        assertFalse(is("four-peat", "1,272,727.12"));          // 27 only three times
        assertTrue(is("quint-start", "333,331.20"));
        assertFalse(is("quint-start", "333.33"));              // the whole number, not a start
        assertTrue(is("five-finish", "1,204,444.44"));
        assertTrue(is("heart-of-five", "1,277,777.58"));
        assertTrue(is("heart-of-five", "27,777.78"));          // seven digits: 2 [7 7 7 7 7] 8
        assertFalse(is("heart-of-five", "77,777.00"));         // middle five are 7 7 7 7 0
        assertTrue(is("glassy", "1,012,112.32"));
        assertFalse(is("glassy", "12,112.32"));                // only seven digits
        assertTrue(is("trampoline", "1,909,090.90"));
        assertTrue(is("trampoline", "1,909,090.91"));          // 9 to 1 is a jump of 8
        assertFalse(is("trampoline", "1,909,090.92"));         // 9 to 2 is only 7
        assertTrue(is("palindrome-timestamp", "1,233.21"));    // 12:33:21
        assertTrue(is("palindrome-timestamp", "122.10"));      // 01:22:10
        assertFalse(is("palindrome-timestamp", "2,332.32"));   // 23:32:32 is a time but not a palindrome
        assertTrue(is("ones-sextet", "1,111,011.15"));
        assertFalse(is("nines-sextet", "1,999,099.15"));       // five 9s
        assertTrue(is("nines-sextet", "1,999,099.95"));
        assertTrue(is("redline", "1,989,999.99"));             // 72
        assertFalse(is("redline", "1,899,999.98"));            // 71
        assertTrue(is("full-binary", "1,101,001.10"));
        assertFalse(is("full-binary", "101,001.10"));          // only eight digits
    }
}
