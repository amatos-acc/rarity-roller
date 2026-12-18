package com.alexander.roller.rarity;

import static org.junit.jupiter.api.Assertions.*;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.Set;
import java.util.stream.Collectors;

import org.junit.jupiter.api.Test;

import com.alexander.roller.roll.Roll;

class RarityEngineTest {

    private final Odds odds = new Odds();
    private final RarityEngine engine = new RarityEngine(odds,
            Clock.fixed(OddsCalculator.REFERENCE_TIME.atZone(ZoneId.systemDefault()).toInstant(), ZoneId.systemDefault()));

    private RarityResult roll(String value) {
        return engine.evaluate(new Roll(Category.parse(value)), OddsCalculator.REFERENCE_TIME);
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
        assertEquals(Tier.MYTHIC, pi.tier());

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
        assertEquals(1, odds.points(byId("below-zero")));       // 1 in 2
        assertEquals(36, odds.points(byId("prime-time")));      // 1 in 1,274
        assertEquals(10_000, odds.points(byId("pi")));          // 1 in 100,000,000.5
        assertEquals(14_142, odds.points(byId("absolute-zero"))); // 1 in 200,000,001
    }

    @Test
    void rarerCategoriesNeverGiveFewerPoints() {
        var sorted = Categories.ALL.stream().sorted(java.util.Comparator.comparingDouble(odds::oneIn)).toList();
        for (int i = 1; i < sorted.size(); i++) {
            assertTrue(odds.points(sorted.get(i)) >= odds.points(sorted.get(i - 1)), sorted.get(i).id());
        }
    }

    @Test
    void rollPointsAreTheSumOfEveryMatch() {
        for (String v : new String[] {"3.14", "0.00", "-4,555.12", "482,019.55"}) {
            RarityResult r = roll(v);
            assertEquals(r.matches().stream().mapToLong(RarityResult.Match::points).sum(), r.points(), v);
        }
        assertTrue(roll("3.14").points() > 10_000);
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
        // Same value, same time → a true tie.
        assertEquals(0, RarityResult.BY_RARITY.compare(roll("482,019.55"), roll("-482,019.55")));
    }
}
