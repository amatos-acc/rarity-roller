package com.alexander.roller.rarity;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Component;

import com.alexander.roller.roll.Roll;

/**
 * The exact odds of every category, read from odds.csv (written by OddsCalculator).
 * If a category has no count in the file, the app refuses to start, so a new
 * category can never go live with made-up odds.
 */
@Component
public class Odds {

    private final Map<String, Long> counts;

    public Odds() {
        this(Categories.ALL);
    }

    Odds(List<Category> categories) {
        this.counts = load();
        List<String> missing = categories.stream().map(Category::id).filter(id -> !counts.containsKey(id)).toList();
        if (!missing.isEmpty()) {
            throw new IllegalStateException("odds.csv has no count for " + missing
                    + ". Run OddsCalculator to recompute the odds.");
        }
    }

    /** How many of the 1,000,000,001 possible rolls match this category. */
    public long count(Category c) {
        return counts.get(c.id());
    }

    /** The "X" in "1 in X". */
    public double oneIn(Category c) {
        return (double) Roll.OUTCOMES / count(c);
    }

    /**
     * Points for matching this category: 100 times the square root of its "1 in X", as a
     * whole number. Every 100 times rarer is worth 10 times more points, so 1 in 2 gives
     * 141 points, 1 in 10,000 gives 10,000 and 1 in 100,000,000 gives 1,000,000.
     * (The factor of 100 just makes the numbers whole and easy to read.)
     */
    public long points(Category c) {
        return Math.round(Math.sqrt(oneIn(c)) * 100);
    }

    public Tier tier(Category c) {
        return Tier.forOneIn(oneIn(c));
    }

    private static Map<String, Long> load() {
        Map<String, Long> map = new HashMap<>();
        try (InputStream in = Odds.class.getResourceAsStream("/odds.csv")) {
            if (in == null) throw new IllegalStateException("odds.csv is missing. Run OddsCalculator.");
            BufferedReader reader = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8));
            String line;
            while ((line = reader.readLine()) != null) {
                if (line.isBlank() || line.startsWith("#") || line.startsWith("id,")) continue;
                String[] parts = line.split(",");
                map.put(parts[0], Long.parseLong(parts[1]));
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return map;
    }
}
