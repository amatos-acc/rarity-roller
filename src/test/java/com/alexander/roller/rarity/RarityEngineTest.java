package com.alexander.roller.rarity;

import static org.junit.jupiter.api.Assertions.*;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Set;
import java.util.stream.Collectors;

import org.junit.jupiter.api.Test;

import com.alexander.roller.roll.Roll;

class RarityEngineTest {

    private final Odds odds = new Odds();
    private final Leaderboard leaderboard = new Leaderboard(odds);
    private final RarityEngine engine = new RarityEngine(odds, leaderboard);

    private RarityResult roll(String value) {
        return engine.evaluate(new Roll(Category.parse(value)));
    }

    private static Category byId(String id) {
        return Categories.ALL.stream().filter(c -> c.id().equals(id)).findFirst().orElseThrow();
    }

    @Test
    void oddsFileMatchesTheCategoryList() throws IOException {
        // If this fails, a category was added, removed or renamed: run OddsCalculator.
        try (InputStream in = Odds.class.getResourceAsStream("/odds.csv")) {
            Set<String> inFile = Arrays.stream(new String(in.readAllBytes(), StandardCharsets.UTF_8).split("\n"))
                    .filter(l -> !l.isBlank() && !l.startsWith("#") && !l.startsWith("id,"))
                    .map(l -> l.split(",")[0])
                    .collect(Collectors.toSet());
            Set<String> inCode = Categories.ALL.stream().map(Category::id).collect(Collectors.toSet());
            assertEquals(inCode, inFile);
        }
    }

    @Test
    void knownCountsAreExact() {
        assertEquals(1, odds.count(byId("absolute-zero")));
        assertEquals(2, odds.count(byId("the-edge")));
        assertEquals(2, odds.count(byId("pi")));
        assertEquals(100_000_000, odds.count(byId("below-zero")));
        assertEquals(100_000_000, odds.count(byId("sunny-side")));
        // .00 endings: 1,000,000 whole numbers each side, plus 1,000,000.00 itself, sharing 0.00
        assertEquals(2_000_001, odds.count(byId("whole-number")));
        // 78,498 primes below 1,000,000, positive and negative
        assertEquals(156_996, odds.count(byId("prime-time")));
        assertEquals(99, odds.count(byId("just-below-zero")));
    }

    @Test
    void tiersFollowTheLimits() {
        assertEquals(Tier.COMMON, Tier.forOneIn(10));
        assertEquals(Tier.UNCOMMON, Tier.forOneIn(10.0001));
        assertEquals(Tier.PRIMORDIAL, Tier.forOneIn(50_000_000));
        assertEquals(Tier.MYTHIC, Tier.forOneIn(50_000_000.25));
        assertEquals(Tier.MYTHIC, odds.tier(byId("absolute-zero")));
        assertEquals(Tier.COMMON, odds.tier(byId("below-zero")));
    }

    @Test
    void bestCategoryIsTheRarestMatch() {
        RarityResult pi = roll("3.14");
        assertEquals("pi", pi.best().category().id());
        assertEquals(Tier.MYTHIC, pi.best().tier()); // the category is Mythic...

        RarityResult zero = roll("0.00");
        assertEquals("absolute-zero", zero.best().category().id());

        // Matches are listed rarest first.
        RarityResult r = roll("-4,555.12");
        for (int i = 1; i < r.matches().size(); i++) {
            assertTrue(r.matches().get(i - 1).oneIn() >= r.matches().get(i).oneIn());
        }
    }

    @Test
    void pointsAreTheSquareRootOfTheOdds() {
        // Stored in hundredths of a point: 141 = 1.41 points.
        assertEquals(141, odds.pointsHundredths(byId("below-zero")));          // √2 = 1.414...
        assertEquals(3_569, odds.pointsHundredths(byId("prime-time")));        // √1,274 = 35.69...
        assertEquals(1_000_000, odds.pointsHundredths(byId("pi")));            // √100,000,000.5
        assertEquals(1_414_214, odds.pointsHundredths(byId("absolute-zero"))); // √200,000,001 = 14,142.136
        assertEquals(1.41, odds.points(byId("below-zero")));
    }

    @Test
    void rarerCategoriesNeverGiveFewerPoints() {
        var sorted = Categories.ALL.stream().sorted(java.util.Comparator.comparingDouble(odds::oneIn)).toList();
        for (int i = 1; i < sorted.size(); i++) {
            assertTrue(odds.pointsHundredths(sorted.get(i)) >= odds.pointsHundredths(sorted.get(i - 1)),
                    sorted.get(i).id());
        }
    }

    @Test
    void rollPointsHalveWithEachLessRareMatch() {
        // Matches come rarest first: the 1st counts in full, the 2nd half, the 3rd a quarter ...
        for (String v : new String[] {"3.14", "0.00", "-4,555.12", "482,019.55"}) {
            RarityResult r = roll(v);
            double expected = 0;
            for (int i = 0; i < r.matches().size(); i++) {
                expected += r.matches().get(i).pointsHundredths() / Math.pow(2, i);
            }
            // Category points are hundredths; the roll keeps four decimals (ten-thousandths).
            assertEquals(Math.round(expected * 100), r.pointsTenThousandths(), v);
            // Never more than twice the rarest match, however many categories pile up.
            assertTrue(r.pointsTenThousandths() < 2 * 100 * r.best().pointsHundredths(), v);
        }
    }

    @Test
    void rollTierComesFromPoints() {
        // ...but the roll 3.14 is Legendary: 12,586.5242 points from 59 matches, led by Pi,
        // and only 29 other rolls score at least as much.
        RarityResult pi = roll("3.14");
        assertEquals(125_865_242, pi.pointsTenThousandths());
        assertEquals(12_586.5242, pi.points());
        assertEquals(Tier.LEGENDARY, pi.tier());

        // The four Mythic rolls: 0.00, -40.00 (where Celsius meets Fahrenheit) and the two ends.
        assertEquals(Tier.MYTHIC, roll("0.00").tier());     // #1 of all 200,000,001 rolls
        assertEquals(Tier.MYTHIC, roll("-40.00").tier());   // #2
        assertEquals(Tier.MYTHIC, roll("1,000,000.00").tier());
        assertEquals(Tier.MYTHIC, roll("-1,000,000.00").tier());
        assertEquals(Tier.PRIMORDIAL, roll("-273.15").tier());  // absolute zero
        // Tiny numbers no longer win just by matching many categories at once.
        assertEquals(Tier.RELIC, roll("1.00").tier());

        // A roll's tier and odds always agree with the leaderboard.
        for (String v : new String[] {"482,019.55", "-995,377.77", "12,321.00", "777,777.77"}) {
            RarityResult r = roll(v);
            assertEquals(leaderboard.tier(r.pointsTenThousandths()), r.tier(), v);
            assertEquals(leaderboard.oneIn(r.pointsTenThousandths()), r.oneIn(), v);
        }
    }

    @Test
    void everyRollMatchesSomething() {
        for (String v : new String[] {"0.00", "0.01", "-0.01", "1,000,000.00", "-1,000,000.00", "482,019.55"}) {
            assertFalse(roll(v).matches().isEmpty(), v);
        }
    }

    @Test
    void comparisonUsesBestCategoryThenTotal() {
        RarityResult pi = roll("3.14");
        RarityResult plain = roll("482,019.55");
        assertTrue(RarityResult.BY_RARITY.compare(pi, plain) > 0);
        // Same value → a true tie.
        assertEquals(0, RarityResult.BY_RARITY.compare(roll("482,019.55"), roll("-482,019.55")));
    }
}
