package com.alexander.roller.rarity;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.NavigableMap;
import java.util.TreeMap;
import java.util.stream.Collectors;
import java.util.zip.GZIPInputStream;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import com.alexander.roller.roll.Roll;

/**
 * Every possible roll ranked by its points, read from
 * leaderboard.csv.gz (a gzipped CSV), which LeaderboardCalculator writes.
 *
 * <p>It answers "how many of the 1,000,000,001 rolls score at least this many points?".
 * That gives a roll's honest "1 in X", and with each tier's roll target (the "even steps"
 * split in {@link Tier}) the fewest points needed for each tier.
 *
 * <p>All points here are in hundredths of a point (3,641.23 points → 364,123), like
 * {@link RarityResult#pointsHundredths()}.
 */
@Component
public class Leaderboard {

    private static final String FINGERPRINT_PREFIX = "# fingerprint: ";

    /** The points totals that occur, highest first. */
    private final long[] points;
    /** atLeast[i] = how many rolls score points[i] or more. */
    private final long[] atLeast;
    /** The fewest points that reach each tier (bad tiers included). */
    private final Map<Tier, Long> minPoints = new EnumMap<>(Tier.class);

    /**
     * Loads leaderboard.csv.gz. The app refuses to start if the file was made with
     * different categories or points, so tiers can never be based on stale counts.
     */
    @Autowired
    public Leaderboard(Odds odds) {
        this(load(fingerprint(Categories.ALL, odds)));
    }

    /** @param rollsWithPoints for each points total, how many rolls score exactly that */
    Leaderboard(NavigableMap<Long, Long> rollsWithPoints) {
        this(Rows.of(rollsWithPoints));
    }

    /**
     * Each points total and how many rolls score exactly it, lowest total first, in plain
     * long arrays. Two million rows take 32 MB this way; as a TreeMap of Long objects they
     * took about 200 MB, more than a 512 MB server can spare.
     */
    record Rows(long[] points, long[] rolls, int size) {
        static Rows of(NavigableMap<Long, Long> map) {
            long[] points = new long[map.size()], rolls = new long[map.size()];
            int i = 0;
            for (Map.Entry<Long, Long> e : map.entrySet()) {
                points[i] = e.getKey();
                rolls[i++] = e.getValue();
            }
            return new Rows(points, rolls, i);
        }
    }

    private Leaderboard(Rows rows) {
        int distinct = rows.size();
        points = new long[distinct];
        atLeast = new long[distinct];
        long running = 0;
        // Highest total first, counting how many rolls reach each one.
        for (int i = 0; i < distinct; i++) {
            int from = distinct - 1 - i;
            running += rows.rolls()[from];
            points[i] = rows.points()[from];
            atLeast[i] = running;
        }
        if (running != Roll.OUTCOMES) {
            throw new IllegalStateException("The leaderboard has " + running + " rolls, expected " + Roll.OUTCOMES);
        }

        // Uncommon and up: each starts at the fewest points that at most 1 roll in X reaches.
        // Ties are never split: if too many rolls share a total, the cutoff moves up,
        // so a tier is never easier to reach than its target.
        for (Tier t : Tier.values()) {
            if (t.isBad() || t == Tier.COMMON) continue;
            double allowed = Roll.OUTCOMES / t.rollOneIn();
            long cutoff = Long.MAX_VALUE;
            for (int k = 0; k < points.length && atLeast[k] <= allowed; k++) cutoff = points[k];
            minPoints.put(t, cutoff);
        }

        // Bad tiers, worst first: each ends at the most points that at most 1 roll in X
        // scores or fewer (again never splitting a tie, so the cutoff moves down), and
        // starts just above the worse tier before it. Common takes everything left over.
        // Oblivion (no target) is always exactly the lowest score possible.
        long lowest = points[points.length - 1];
        long from = lowest;
        for (Tier t : Tier.values()) {
            minPoints.put(t, from);
            if (!t.isBad()) break;                // that was Common
            if (t == Tier.OBLIVION) {
                from = lowest + 1;
                continue;
            }
            double allowed = Roll.OUTCOMES / t.rollOneIn();
            for (int k = points.length - 1; k >= 0 && atMost(points[k]) <= allowed; k--) {
                from = Math.max(from, points[k] + 1);
            }
        }
    }

    /** How many rolls score at most {@code p} points (points are whole hundredths). */
    public long atMost(long p) {
        return Roll.OUTCOMES - atLeast(p + 1);
    }

    /** The "X" in "1 in X rolls score this many points or fewer": how bad a roll this low is. */
    public double bottomOneIn(long p) {
        long n = atMost(p);
        return n == 0 ? Double.POSITIVE_INFINITY : (double) Roll.OUTCOMES / n;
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
        Tier result = Tier.values()[0];
        for (Tier t : Tier.values()) {
            if (p >= minPoints.get(t)) result = t;
        }
        return result;
    }

    /** The fewest points that reach this tier. */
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
     * A short code for the categories, points and points formula the leaderboard was
     * counted with. If any category is added, removed or changes its points, or the way
     * points combine changes ({@link Points#FORMULA}), the code changes.
     */
    static String fingerprint(List<Category> categories, Odds odds) {
        String all = Points.FORMULA + ";" + categories.stream()
                .map(c -> c.id() + ":" + odds.points(c))
                .sorted()
                .collect(Collectors.joining(","));
        return Integer.toHexString(all.hashCode());
    }

    private static Rows load(String expectedFingerprint) {
        long[] points = new long[1 << 21], rolls = new long[1 << 21];   // grown if a later file needs more
        int size = 0;
        long previous = Long.MIN_VALUE;
        String fingerprint = null;
        try (InputStream in = Leaderboard.class.getResourceAsStream("/leaderboard.csv.gz")) {
            if (in == null) throw new IllegalStateException("leaderboard.csv.gz is missing. Run LeaderboardCalculator.");
            // 1.2 million rows: gzipped it is a few megabytes instead of about twenty.
            BufferedReader reader = new BufferedReader(new InputStreamReader(new GZIPInputStream(in), StandardCharsets.UTF_8));
            String line;
            while ((line = reader.readLine()) != null) {
                if (line.startsWith(FINGERPRINT_PREFIX)) fingerprint = line.substring(FINGERPRINT_PREFIX.length()).trim();
                if (line.isBlank() || line.startsWith("#") || line.startsWith("points")) continue;
                int comma = line.indexOf(',');
                long p = Long.parseLong(line, 0, comma, 10);
                if (p <= previous) throw new IllegalStateException("leaderboard.csv.gz is not sorted at " + p);
                previous = p;
                if (size == points.length) {
                    points = Arrays.copyOf(points, size * 2);
                    rolls = Arrays.copyOf(rolls, size * 2);
                }
                points[size] = p;
                rolls[size++] = Long.parseLong(line, comma + 1, line.length(), 10);
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        if (!expectedFingerprint.equals(fingerprint)) {
            throw new IllegalStateException("leaderboard.csv.gz is out of date (categories or points changed)."
                    + " Run LeaderboardCalculator.");
        }
        return new Rows(points, rolls, size);
    }

    static String fingerprintLine(String fingerprint) {
        return FINGERPRINT_PREFIX + fingerprint + "\n";
    }
}
