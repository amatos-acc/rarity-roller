package com.alexander.roller.rarity;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.NavigableMap;
import java.util.TreeMap;
import java.util.stream.IntStream;
import java.util.zip.GZIPOutputStream;

import com.alexander.roller.roll.Roll;

/**
 * A one-off tool, like {@link OddsCalculator}. It scores all 1,000,000,001 possible rolls
 * and records how many rolls get each points total: the "leaderboard" of every
 * possible roll. The website uses it to tell how rare a roll's points are.
 *
 * <p>Points are counted in hundredths of a point (3,641.23 points → 364,123),
 * exactly as the website combines them ({@link Points}).
 *
 * <p>Run it after changing any category or the points formula, and after OddsCalculator:
 * <pre>./mvnw -q compile && java -cp target/classes com.alexander.roller.rarity.LeaderboardCalculator</pre>
 */
public final class LeaderboardCalculator {

    private static final Path OUTPUT = Path.of("src/main/resources/leaderboard.csv.gz");

    /** Rolls scoring at least this many points (500,000) are listed by name in the report. */
    private static final long TOP_LIST = 500_000 * Points.SCALE;

    /**
     * Totals below this (20,000 points) are counted in an array, one slot per
     * hundredth; that is where almost every roll lands. The few rolls above it are
     * counted in a map, so no huge, nearly empty array is needed.
     */
    private static final int DENSE_LIMIT = (int) (20_000 * Points.SCALE);

    /** One roll on the top list. */
    record Top(long hundredths, long points) {}

    /** How many rolls get each points total, plus the highest-scoring rolls. */
    record Result(NavigableMap<Long, Long> rollsWithPoints, List<Top> top) {}

    public static void main(String[] args) throws IOException {
        Odds odds = new Odds();
        List<Category> cats = Categories.ALL;
        System.out.printf("Scoring %,d rolls with %d categories...%n", Roll.OUTCOMES, cats.size());

        long start = System.nanoTime();
        NumberSets.warmUp();
        Result result = score(cats, odds);
        System.out.printf("Done in %.1f s%n%n", (System.nanoTime() - start) / 1e9);

        Leaderboard board = new Leaderboard(result.rollsWithPoints());
        report(board, result.rollsWithPoints(), result.top());
        write(result.rollsWithPoints(), Leaderboard.fingerprint(cats, odds));
    }

    /** One chunk's counts: an array for the crowded low totals, a map for the rest. */
    private static final class Counts {
        final int[] low = new int[DENSE_LIMIT];
        final Map<Long, Long> high = new HashMap<>();
        final List<Top> top = new ArrayList<>();

        void add(long rollHundredths, long points) {
            if (points < DENSE_LIMIT) low[(int) points]++;
            else high.merge(points, 1L, Long::sum);
            if (points >= TOP_LIST) top.add(new Top(rollHundredths, points));
        }
    }

    static Result score(List<Category> cats, Odds odds) {
        int n = cats.size();
        long[] points = new long[n];
        for (int i = 0; i < n; i++) points[i] = odds.points(cats.get(i));
        int[] plain = IntStream.range(0, n).filter(i -> !cats.get(i).signAware()).toArray();
        int[] signed = IntStream.range(0, n).filter(i -> cats.get(i).signAware()).toArray();

        // Two chunks per CPU core: enough to keep every core busy, while each chunk's
        // 8 MB counting array is only held a few dozen times, not hundreds.
        int chunks = Runtime.getRuntime().availableProcessors() * 2;
        long sizes = Roll.MAX + 1; // sizes 0 .. 500,000,000 in hundredths
        long per = (sizes + chunks - 1) / chunks;

        // Each chunk counts its own rolls; the results are then merged into one map.
        List<Counts> parts = IntStream.range(0, chunks).parallel().mapToObj(chunk -> {
            Counts counts = new Counts();
            RollFacts f = new RollFacts();
            // Points of the categories this roll matches; Points.combine sorts the scratch copy.
            long[] shared = new long[n];
            long[] scratch = new long[n];
            long from = chunk * per;
            long to = Math.min(sizes, from + per);
            for (long abs = from; abs < to; abs++) {
                f.set(abs, false);
                // Sign-free categories match +abs and -abs alike, so they are checked once.
                int nShared = 0;
                for (int i : plain) {
                    if (cats.get(i).matches(f)) shared[nShared++] = points[i];
                }
                System.arraycopy(shared, 0, scratch, 0, nShared);
                int k = nShared;
                for (int i : signed) {
                    if (cats.get(i).matches(f)) scratch[k++] = points[i];
                }
                counts.add(abs, Points.combine(scratch, k));

                if (abs != 0) {
                    f.setNegative(true);
                    System.arraycopy(shared, 0, scratch, 0, nShared);
                    k = nShared;
                    for (int i : signed) {
                        if (cats.get(i).matches(f)) scratch[k++] = points[i];
                    }
                    counts.add(-abs, Points.combine(scratch, k));
                }
            }
            return counts;
        }).toList();

        NavigableMap<Long, Long> all = new TreeMap<>();
        List<Top> top = new ArrayList<>();
        long[] low = new long[DENSE_LIMIT];
        for (Counts c : parts) {
            for (int p = 0; p < DENSE_LIMIT; p++) low[p] += c.low[p];
            c.high.forEach((p, count) -> all.merge(p, count, Long::sum));
            top.addAll(c.top);
        }
        for (int p = 0; p < DENSE_LIMIT; p++) if (low[p] > 0) all.put((long) p, low[p]);
        top.sort(Comparator.comparingLong(Top::points).reversed());
        return new Result(all, top);
    }

    private static String pts(long hundredths) {
        return String.format(Locale.US, "%,.2f", hundredths / (double) Points.SCALE);
    }

    static void report(Leaderboard board, NavigableMap<Long, Long> rollsWithPoints, List<Top> top) {
        System.out.println("Roll tiers (even steps)");
        System.out.println("Tier          Target 1 in   Lowest points   Rolls in tier   Share of rolls   This tier or better");
        Tier[] tiers = Tier.values();
        for (int i = 0; i < tiers.length; i++) {
            Tier t = tiers[i];
            long rolls = board.rollsInTier(t);
            boolean reached = board.minPoints(t) != Long.MAX_VALUE;
            String howRare;
            if (t.isBad()) {   // bad tiers count from the bottom: this tier or worse
                long highest = board.minPoints(tiers[i + 1]) - 1;
                howRare = rolls == 0 ? "-" : String.format(Locale.US, "bottom 1 in %,.1f", board.bottomOneIn(highest));
            } else {
                howRare = reached ? String.format(Locale.US, "1 in %,.1f", board.oneIn(board.minPoints(t))) : "-";
            }
            System.out.printf(Locale.US, "%-12s %12s %15s %15s %15s   %s%n", t.label(),
                    t == Tier.OBLIVION ? "lowest only"
                            : (t.isBad() ? "bottom " : "") + String.format(Locale.US, "%,.0f", t.rollOneIn()),
                    reached ? pts(board.minPoints(t)) : "none",
                    String.format(Locale.US, "%,d", rolls),
                    String.format(Locale.US, "%.4f%%", 100.0 * rolls / Roll.OUTCOMES),
                    howRare);
        }

        // How often two random rolls score exactly the same.
        double tie = 0;
        for (long count : rollsWithPoints.values()) {
            double share = (double) count / Roll.OUTCOMES;
            tie += share * share;
        }
        System.out.printf(Locale.US, "%nDifferent points totals: %,d. Two random rolls tie 1 time in %,.0f.%n",
                rollsWithPoints.size(), 1 / tie);

        System.out.printf("%nRolls with %s+ points (%d):%n", pts(TOP_LIST), top.size());
        int place = 0;
        for (Top t : top) {
            place++;
            if (place > 30) {
                System.out.println("  ...");
                break;
            }
            System.out.printf(Locale.US, "  #%-3d %14s  %10s points  %s%n", place, new Roll(t.hundredths()).display(),
                    pts(t.points()), board.tier(t.points()).label());
        }
    }

    static void write(NavigableMap<Long, Long> rollsWithPoints, String fingerprint) throws IOException {
        StringBuilder sb = new StringBuilder(String.format(Locale.US, "# How many of the %,d rolls score exactly each points total,%n", Roll.OUTCOMES));
        sb.append("# in hundredths of a point (364123 = 3,641.23 points).\n");
        sb.append("# Generated by LeaderboardCalculator; do not edit by hand.\n");
        sb.append(Leaderboard.fingerprintLine(fingerprint));
        sb.append("points_hundredths,rolls\n");
        rollsWithPoints.forEach((p, count) -> sb.append(p).append(',').append(count).append('\n'));
        try (OutputStream out = new GZIPOutputStream(Files.newOutputStream(OUTPUT))) {
            out.write(sb.toString().getBytes(StandardCharsets.UTF_8));
        }
        System.out.println("\nWrote " + OUTPUT);
    }
}
