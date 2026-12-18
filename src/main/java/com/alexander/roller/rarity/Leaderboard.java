package com.alexander.roller.rarity;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import com.alexander.roller.roll.Roll;

/**
 * Every possible roll ranked by its points, read from
 * leaderboard.csv, which LeaderboardCalculator writes.
 *
 * <p>It answers "how many of the 200,000,001 rolls score at least this many points?".
 * That gives a roll's honest "1 in X", and with each tier's roll target (the "Ramp"
 * split in {@link Tier}) the fewest points needed for each tier.
 */
@Component
public class Leaderboard {

    private static final String FINGERPRINT_PREFIX = "# fingerprint: ";

    /** The points totals that occur, highest first. */
    private final long[] points;
    /** atLeast[i] = how many rolls score points[i] or more. */
    private final long[] atLeast;
    /** The fewest points that reach each tier. */
    private final Map<Tier, Long> minPoints = new EnumMap<>(Tier.class);

    /**
     * Loads leaderboard.csv. The app refuses to start if the file was made with
     * different categories or points, so tiers can never be based on stale counts.
     */
    @Autowired
    public Leaderboard(Odds odds) {
        this(load(fingerprint(Categories.ALL, odds)));
    }

    /** @param rollsWithPoints rollsWithPoints[p] = how many rolls score exactly p points */
    Leaderboard(long[] rollsWithPoints) {
        int distinct = 0;
        for (long r : rollsWithPoints) if (r > 0) distinct++;
        points = new long[distinct];
        atLeast = new long[distinct];
        long running = 0;
        int i = 0;
        for (int p = rollsWithPoints.length - 1; p >= 0; p--) {
            if (rollsWithPoints[p] == 0) continue;
            running += rollsWithPoints[p];
            points[i] = p;
            atLeast[i] = running;
            i++;
        }
        if (running != Roll.OUTCOMES) {
            throw new IllegalStateException("The leaderboard has " + running + " rolls, expected " + Roll.OUTCOMES);
        }

        // Each tier starts at the fewest points that at most 1 roll in X reaches.
        // Ties are never split: if too many rolls share a total, the cutoff moves up,
        // so a tier is never easier to reach than its target.
        for (Tier t : Tier.values()) {
            double allowed = Roll.OUTCOMES / t.rollOneIn();
            long cutoff = Long.MAX_VALUE;
            for (int k = 0; k < points.length && atLeast[k] <= allowed; k++) cutoff = points[k];
            minPoints.put(t, cutoff);
        }
    }

    /** How many rolls score at least {@code p} points. */
    public long atLeast(long p) {
        // points is sorted highest first; find the last entry that is still >= p.
        int lo = 0, hi = points.length - 1, found = -1;
        while (lo <= hi) {
            int mid = (lo + hi) >>> 1;
            if (points[mid] >= p) {
                found = mid;
                lo = mid + 1;
            } else {
                hi = mid - 1;
            }
        }
        return found < 0 ? 0 : atLeast[found];
    }

    /** The "X" in "1 in X rolls score this many points or more". */
    public double oneIn(long p) {
        long n = atLeast(p);
        return n == 0 ? Double.POSITIVE_INFINITY : (double) Roll.OUTCOMES / n;
    }

    /** The tier of a roll with this many tier points. */
    public Tier tier(long p) {
        Tier result = Tier.COMMON;
        for (Tier t : Tier.values()) {
            if (p >= minPoints.get(t)) result = t;
        }
        return result;
    }

    /** The fewest tier points that reach this tier. */
    public long minPoints(Tier t) {
        return minPoints.get(t);
    }

    /** How many rolls land in this tier. */
    public long rollsInTier(Tier t) {
        long from = atLeast(minPoints(t));
        int next = t.ordinal() + 1;
        long above = next < Tier.values().length ? atLeast(minPoints(Tier.values()[next])) : 0;
        return from - above;
    }

    /**
     * A short code for the categories and points the leaderboard was counted with.
     * If any category is added, removed or changes its points, the code changes.
     */
    static String fingerprint(List<Category> categories, Odds odds) {
        String all = categories.stream()
                .map(c -> c.id() + ":" + odds.points(c))
                .sorted()
                .collect(Collectors.joining(","));
        return Integer.toHexString(all.hashCode());
    }

    private static long[] load(String expectedFingerprint) {
        List<long[]> rows = new ArrayList<>();
        String fingerprint = null;
        try (InputStream in = Leaderboard.class.getResourceAsStream("/leaderboard.csv")) {
            if (in == null) throw new IllegalStateException("leaderboard.csv is missing. Run LeaderboardCalculator.");
            BufferedReader reader = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8));
            String line;
            while ((line = reader.readLine()) != null) {
                if (line.startsWith(FINGERPRINT_PREFIX)) fingerprint = line.substring(FINGERPRINT_PREFIX.length()).trim();
                if (line.isBlank() || line.startsWith("#") || line.startsWith("points,")) continue;
                String[] parts = line.split(",");
                rows.add(new long[] {Long.parseLong(parts[0]), Long.parseLong(parts[1])});
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        if (!expectedFingerprint.equals(fingerprint)) {
            throw new IllegalStateException("leaderboard.csv is out of date (categories or points changed)."
                    + " Run LeaderboardCalculator.");
        }
        long max = rows.stream().mapToLong(r -> r[0]).max().orElse(0);
        long[] rollsWithPoints = new long[(int) max + 1];
        for (long[] r : rows) rollsWithPoints[(int) r[0]] = r[1];
        return rollsWithPoints;
    }

    static String fingerprintLine(String fingerprint) {
        return FINGERPRINT_PREFIX + fingerprint + "\n";
    }
}
