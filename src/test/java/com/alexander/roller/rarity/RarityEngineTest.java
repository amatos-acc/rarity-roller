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
        assertEquals(200_000_000, odds.count(byId("below-zero")));
        assertEquals(200_000_000, odds.count(byId("sunny-side")));
        // .00 endings: 2,000,000 whole numbers each side, plus 2,000,000.00 itself, sharing 0.00
        assertEquals(4_000_001, odds.count(byId("whole-number")));
        // 148,933 primes below 2,000,000, positive and negative
        assertEquals(297_866, odds.count(byId("prime-time")));
        assertEquals(99, odds.count(byId("just-below-zero")));
    }

    @Test
    void tiersFollowTheLimits() {
        assertEquals(Tier.COMMON, Tier.forOneIn(7.3));
        assertEquals(Tier.UNCOMMON, Tier.forOneIn(7.3001));
        assertEquals(Tier.NOTED, Tier.forOneIn(54));       // one of the four newer category tiers
        assertEquals(Tier.PRIMORDIAL, Tier.forOneIn(190_000_000));
        assertEquals(Tier.MYTHIC, Tier.forOneIn(190_000_000.25));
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
        assertEquals(141, odds.points(byId("below-zero")));          // 100 × √2 = 141.4...
        assertEquals(3_665, odds.points(byId("prime-time")));        // 100 × √1,342.9 = 3,664.5...
        assertEquals(1_414_214, odds.points(byId("pi")));            // 100 × √200,000,000.5
        assertEquals(2_000_000, odds.points(byId("absolute-zero"))); // 100 × √400,000,001 = 2,000,000.0
    }

    @Test
    void rarerCategoriesNeverGiveFewerPoints() {
        var sorted = Categories.ALL.stream().sorted(java.util.Comparator.comparingDouble(odds::oneIn)).toList();
        for (int i = 1; i < sorted.size(); i++) {
            assertTrue(odds.points(sorted.get(i)) >= odds.points(sorted.get(i - 1)),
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
                expected += r.matches().get(i).points() / Math.pow(2, i);
            }
            // Category points are whole; the roll keeps two decimals (hundredths).
            assertEquals(Math.round(expected * 100), r.pointsHundredths(), v);
            // Never more than twice the rarest match, however many categories pile up.
            assertTrue(r.pointsHundredths() < 2 * 100 * r.best().points(), v);
        }
    }

    @Test
    void rollTierComesFromPoints() {
        // ...but the roll 3.14 is Immortal: 1,779,778.37 points from 68 matches, led by Pi,
        // and only 31 other rolls score at least as much.
        RarityResult pi = roll("3.14");
        assertEquals(177_977_837, pi.pointsHundredths());
        assertEquals(1_779_778.37, pi.points());
        assertEquals(Tier.IMMORTAL, pi.tier());

        // The two Zenith rolls, 0.00 and -40.00 (where Celsius meets Fahrenheit). Infinite holds
        // the two ends of the range, ±2,000,000.00 (eight 0s since Ghost world), and -999,999.99 (#5).
        // -273.15 (absolute zero) is #7 and -1.62 (#10, minus the golden ratio) the last Transcendent roll.
        assertEquals(Tier.ZENITH, roll("0.00").tier());     // #1 of all 400,000,001 rolls
        assertEquals(Tier.ZENITH, roll("-40.00").tier());   // #2
        assertEquals(Tier.INFINITE, roll("-2,000,000.00").tier());  // #3
        assertEquals(Tier.INFINITE, roll("-999,999.99").tier());    // #5
        assertEquals(Tier.TRANSCENDENT, roll("-273.15").tier());    // #7
        assertEquals(Tier.TRANSCENDENT, roll("-1.62").tier());   // #10
        // Tiny numbers no longer win just by matching many categories at once.
        assertEquals(Tier.TITANIC, roll("1.00").tier());   // one of the 78 Titanic rolls

        // A roll's tier and odds always agree with the leaderboard.
        for (String v : new String[] {"482,019.55", "-995,377.77", "12,321.00", "777,777.77"}) {
            RarityResult r = roll(v);
            assertEquals(leaderboard.tier(r.pointsHundredths()), r.tier(), v);
            assertEquals(leaderboard.oneIn(r.pointsHundredths()), r.oneIn(), v);
        }
    }

    @Test
    void everyRollMatchesSomething() {
        for (String v : new String[] {"0.00", "0.01", "-0.01", "2,000,000.00", "-2,000,000.00", "482,019.55", "-1,414,213.56"}) {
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
