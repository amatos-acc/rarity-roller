package com.alexander.roller.rarity;

import static org.junit.jupiter.api.Assertions.*;

import java.util.List;
import java.util.Random;

import org.junit.jupiter.api.Test;

import com.alexander.roller.roll.Roll;

class NearMissesTest {

    private static final Odds ODDS = new Odds();
    private static final RarityEngine ENGINE = new RarityEngine(ODDS, new Leaderboard(ODDS));
    private final NearMisses nearMisses = new NearMisses(ENGINE);

    private List<NearMisses.NearMiss> find(Roll roll) {
        return nearMisses.find(roll, ENGINE.evaluate(roll), 3);
    }

    @Test
    void fourSevensIsOneDigitOffJackpot() {
        // 77,017.73 has four 7s (Lucky streak); turning the 0, the 1 or the 3 into a 7 makes five.
        List<NearMisses.NearMiss> found = nearMisses.find(new Roll(7_701_773), ENGINE.evaluate(new Roll(7_701_773)), 50);
        NearMisses.NearMiss jackpot = found.stream().filter(n -> n.category().id().equals("jackpot")).findFirst().orElseThrow();
        assertEquals(7, jackpot.digit());
        assertTrue(List.of(2, 3, 6).contains(jackpot.position()), "changes the 0, 1 or 3, not " + jackpot.position());
    }

    @Test
    void everyNearMissIsRealAndOneDigitAway() {
        Random random = new Random(11);
        for (int i = 0; i < 400; i++) {
            Roll roll = new Roll(random.nextLong(Roll.MIN, Roll.MAX + 1));
            RarityResult result = ENGINE.evaluate(roll);
            List<NearMisses.NearMiss> found = nearMisses.find(roll, result, 3);
            assertTrue(found.size() <= 3);
            double previous = Double.MAX_VALUE;
            for (NearMisses.NearMiss n : found) {
                Category c = n.category();
                assertFalse(c.matches(RollFacts.of(roll)), c.id() + " already matches " + roll.display());
                assertTrue(c.matches(RollFacts.of(n.roll())), c.id() + " should match " + n.roll().display());
                assertFalse(NearMisses.hidden(c), c.id() + " is a hidden maths rule");
                assertTrue(ODDS.oneIn(c) > result.best().oneIn(), c.id() + " is commoner than the roll's best match");
                assertTrue(ODDS.oneIn(c) <= previous, "rarest first");
                previous = ODDS.oneIn(c);

                // Same sign, same number of digits, exactly one digit different: the one named.
                RollFacts a = RollFacts.of(roll), b = RollFacts.of(n.roll());
                assertEquals(roll.isNegative(), n.roll().isNegative());
                assertEquals(a.len(), b.len());
                for (int k = 0; k < a.len(); k++) {
                    if (k == n.position()) assertEquals(n.digit(), b.digit(k));
                    else assertEquals(a.digit(k), b.digit(k));
                }
                assertNotEquals(a.digit(n.position()), n.digit());

                // The changed digit is one the category's rule looks at (its Why? highlights it,
                // or the rule reads every digit, like Repdigit).
                assertTrue(c.lookedAt(b).contains(n.position()), c.id());
            }
            assertEquals(found.size(), found.stream().map(NearMisses.NearMiss::roll).distinct().count(), "one category per number");
        }
    }

    @Test
    void suspenseIsAboutARealMoment() {
        Random random = new Random(5);
        int hits = 0, misses = 0, rolls = 3000;
        for (int i = 0; i < rolls; i++) {
            Roll roll = new Roll(random.nextLong(Roll.MIN, Roll.MAX + 1));
            RarityResult result = ENGINE.evaluate(roll);
            List<NearMisses.NearMiss> found = nearMisses.find(roll, result, 3);
            var moment = nearMisses.suspense(roll, result, found);
            if (moment.isEmpty()) continue;
            NearMisses.Suspense s = moment.get();
            Category c = s.category();
            assertFalse(NearMisses.HIDDEN.contains(c.theme()), c.id() + ": maths never gets a build-up");
            assertEquals(s.hit(), c.matches(RollFacts.of(roll)), c.id());
            int landing = RollFacts.of(roll).digit(s.position());
            if (s.hit()) assertEquals(landing, s.digit(), "a hit needs the digit that lands");
            else assertNotEquals(landing, s.digit(), "a miss needed a different digit");
            if (s.hit()) {
                hits++;
                assertEquals(result.best().category(), c, "a hit is the roll's best match");
                assertTrue(ODDS.oneIn(c) >= NearMisses.SUSPENSE_HIT_ONE_IN);
                // Changing the decisive digit can break the match.
                boolean[] breaks = {false};
                NearMisses.forEachNeighbour(roll, (n, position, digit, facts) -> {
                    if (position == s.position() && !c.matches(facts)) breaks[0] = true;
                });
                assertTrue(breaks[0], c.id() + " doesn't depend on digit " + s.position());
            } else {
                misses++;
                assertTrue(ODDS.oneIn(c) >= NearMisses.SUSPENSE_MISS_ONE_IN);
                assertTrue(found.stream().anyMatch(n -> n.category() == c && n.position() == s.position() && n.digit() == s.digit()));
            }
        }
        // About one roll in nine gets a build-up, and about a third of those hit.
        double share = (hits + misses) / (double) rolls;
        assertTrue(share > 0.05 && share < 0.2, "build-ups on " + share + " of rolls");
        assertTrue(hits > misses / 4, hits + " hits, " + misses + " misses");
    }

    @Test
    void neighboursNeverLeaveTheRange() {
        // 2,000,000.00 is the top: no digit of it can go up without passing the limit.
        NearMisses.forEachNeighbour(new Roll(Roll.MAX), (n, position, digit, facts) ->
                assertTrue(Math.abs(n.hundredths()) <= Roll.MAX));
        int[] count = {0};
        NearMisses.forEachNeighbour(new Roll(5), (n, position, digit, facts) -> count[0]++);   // 0.05: digits 0 0 5
        assertEquals(27, count[0]);   // 3 digits × 9 other digits; 0.05 has no leading digit to protect
    }

    @Test
    void someMathsRulesAreNearMissesToo() {
        // Every shown maths rule is a real category.
        java.util.Set<String> ids = new java.util.HashSet<>();
        for (Category c : Categories.ALL) ids.add(c.id());
        for (String id : NearMisses.SHOWN_MATH) assertTrue(ids.contains(id), id);

        // A roll, and a maths near miss it should list (the roll one digit away).
        String[][] cases = {
            {"772,356.40", "first-primes", "772,357.40"},       // has 2357
            {"772,050.40", "gauss-sum", "772,050.50"},           // has 5050
            {"100,001.00", "power-of-ten", "100,000.00"},
            {"314,159.36", "constant-digits", "314,159.26"},     // pi
            {"1,034.00", "power-of-two", "1,024.00"},
            {"497.00", "perfect-number", "496.00"},
            {"5,041.00", "factorial", "5,040.00"},
            {"181.00", "perfect-game", "180.00"},
            {"14,631.00", "power-of-eleven", "14,641.00"},
            {"1,739.00", "taxicab", "1,729.00"},
            {"1,214,438.00", "double-group", "1,214,428.00"},    // 428 = 2 × 214
            {"772,356.40", "half-group", "772,386.40"},          // 386 = 772 ÷ 2
            {"1,343,353.00", "cube-echo", "1,343,343.00"},
            {"10.25", "hidden-power-of-two", "10.24"},           // 1,024
            {"0.34", "hidden-factorial", "0.24"},                // 24
            {"4.97", "hidden-perfect", "4.96"},                  // 496
        };
        for (String[] c : cases) {
            Roll roll = Roll.parse(c[0]);
            List<NearMisses.NearMiss> found = nearMisses.find(roll, ENGINE.evaluate(roll), 3);
            assertTrue(found.stream().anyMatch(n -> n.category().id().equals(c[1]) && n.roll().display().equals(c[2])),
                    c[0] + " should be one digit off " + c[1] + " (" + c[2] + "), got "
                            + found.stream().map(n -> n.category().id()).toList());
        }

        // The rest of maths stays hidden: 1,022 is one digit off 1,021, a prime, but never says so.
        assertTrue(NearMisses.hidden(Categories.ALL.stream().filter(c -> c.id().equals("prime-time")).findFirst().orElseThrow()));
    }
}
