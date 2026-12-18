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

    /** How many of the 200,000,001 possible rolls match this category. */
    public long count(Category c) {
        return counts.get(c.id());
    }

    /** The "X" in "1 in X". */
    public double oneIn(Category c) {
        return (double) Roll.OUTCOMES / count(c);
    }

    /**
     * Points for matching this category: the square root of its "1 in X", kept to 2
     * decimal places. Every 100 times rarer is worth 10 times more points, so 1 in 2
     * gives 1.41 points, 1 in 10,000 gives 100.00 and 1 in 100,000,000 gives 10,000.00.
     *
     * <p>Like rolls, points are stored as a whole number of hundredths (1.41 → 141), so
     * adding them up is always exact.
     */
    public long pointsHundredths(Category c) {
        return Math.round(Math.sqrt(oneIn(c)) * 100);
    }

    /** The same points as a decimal number, for showing: 1.41. */
    public double points(Category c) {
        return pointsHundredths(c) / 100.0;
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
