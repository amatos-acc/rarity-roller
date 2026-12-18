package com.alexander.roller.rarity;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.stream.IntStream;

import com.alexander.roller.roll.Roll;

/**
 * A one-off tool, like {@link OddsCalculator}. It scores all 200,000,001 possible rolls
 * and records how many rolls get each points total: the "leaderboard" of every
 * possible roll. The website uses it to tell how rare a roll's points are.
 *
 * <p>Run it after changing any category or the points formula, and after OddsCalculator:
 * <pre>./mvnw -q compile && java -cp target/classes com.alexander.roller.rarity.LeaderboardCalculator</pre>
 */
public final class LeaderboardCalculator {

    private static final Path OUTPUT = Path.of("src/main/resources/leaderboard.csv");

    /** Rolls scoring at least this many points are listed by name in the report. */
    private static final long TOP_LIST_POINTS = 5_000;

    /** One roll on the top list. */
    record Top(long hundredths, long points) {}

    /** The counts per points total, plus the highest-scoring rolls. */
    record Result(long[] rollsWithPoints, List<Top> top) {}

    public static void main(String[] args) throws IOException {
        Odds odds = new Odds();
        List<Category> cats = Categories.ALL;
        System.out.printf("Scoring %,d rolls with %d categories...%n",
                Roll.OUTCOMES, cats.size());

        long start = System.nanoTime();
        NumberSets.warmUp();
        Result result = score(cats, odds);
        System.out.printf("Done in %.1f s%n%n", (System.nanoTime() - start) / 1e9);

        Leaderboard board = new Leaderboard(result.rollsWithPoints());
        report(board, result.top());
        write(result.rollsWithPoints(), Leaderboard.fingerprint(Categories.ALL, odds));
    }

    static Result score(List<Category> cats, Odds odds) {
        int n = cats.size();
        long[] points = new long[n];
        long maxPoints = 0;
        for (int i = 0; i < n; i++) {
            points[i] = odds.points(cats.get(i));
            maxPoints += points[i];
        }
        int[] plain = IntStream.range(0, n).filter(i -> !cats.get(i).signAware()).toArray();
        int[] signed = IntStream.range(0, n).filter(i -> cats.get(i).signAware()).toArray();
        int size = (int) maxPoints + 1;

        int chunks = 200;
        long sizes = Roll.MAX + 1; // sizes 0 .. 100,000,000 in hundredths
        long per = (sizes + chunks - 1) / chunks;

        record Part(long[] histogram, List<Top> top) {}

        Part total = IntStream.range(0, chunks).parallel().mapToObj(chunk -> {
            long[] histogram = new long[size];
            List<Top> top = new ArrayList<>();
            RollFacts f = new RollFacts();
            long from = chunk * per;
            long to = Math.min(sizes, from + per);
            for (long abs = from; abs < to; abs++) {
                f.set(abs, false);
                // Sign-free categories give the same points to +abs and -abs.
                long shared = 0;
                for (int i : plain) {
                    if (cats.get(i).matches(f)) shared += points[i];
                }
                long positive = shared;
                for (int i : signed) {
                    if (cats.get(i).matches(f)) positive += points[i];
                }
                histogram[(int) positive]++;
                if (positive >= TOP_LIST_POINTS) top.add(new Top(abs, positive));

                if (abs != 0) {
                    f.setNegative(true);
                    long negative = shared;
                    for (int i : signed) {
                        if (cats.get(i).matches(f)) negative += points[i];
                    }
                    histogram[(int) negative]++;
                    if (negative >= TOP_LIST_POINTS) top.add(new Top(-abs, negative));
                }
            }
            return new Part(histogram, top);
        }).reduce((a, b) -> {
            for (int i = 0; i < size; i++) a.histogram()[i] += b.histogram()[i];
            a.top().addAll(b.top());
            return a;
        }).orElseThrow();

        List<Top> top = new ArrayList<>(total.top());
        top.sort(Comparator.comparingLong(Top::points).reversed());
        return new Result(total.histogram(), top);
    }

    static void report(Leaderboard board, List<Top> top) {
        System.out.println("Roll tiers (Ramp split)");
        System.out.println("Tier          Target 1 in   Lowest points   Rolls in tier   Share of rolls   This tier or better");
        for (Tier t : Tier.values()) {
            long rolls = board.rollsInTier(t);
            boolean reached = board.minPoints(t) != Long.MAX_VALUE;
            System.out.printf(Locale.US, "%-12s %12s %15s %15s %15s   %s%n", t.label(),
                    String.format(Locale.US, "%,.0f", t.rollOneIn()),
                    reached ? String.format(Locale.US, "%,d", board.minPoints(t)) : "none",
                    String.format(Locale.US, "%,d", rolls),
                    String.format(Locale.US, "%.4f%%", 100.0 * rolls / Roll.OUTCOMES),
                    reached ? String.format(Locale.US, "1 in %,.1f", board.oneIn(board.minPoints(t))) : "-");
        }

        System.out.printf("%nRolls with %,d+ points (%d):%n", TOP_LIST_POINTS, top.size());
        int place = 0;
        for (Top t : top) {
            place++;
            if (place > 80) {
                System.out.println("  ...");
                break;
            }
            System.out.printf(Locale.US, "  #%-3d %14s  %,7d points  %s%n", place, new Roll(t.hundredths()).display(),
                    t.points(), board.tier(t.points()).label());
        }
    }

    static void write(long[] histogram, String fingerprint) throws IOException {
        StringBuilder sb = new StringBuilder("# How many of the 200,000,001 rolls score exactly each points total\n");
        sb.append("# Generated by LeaderboardCalculator; do not edit by hand.\n");
        sb.append(Leaderboard.fingerprintLine(fingerprint));
        sb.append("points,rolls\n");
        for (int p = 0; p < histogram.length; p++) {
            if (histogram[p] > 0) sb.append(p).append(',').append(histogram[p]).append('\n');
        }
        Files.writeString(OUTPUT, sb.toString());
        System.out.println("\nWrote " + OUTPUT);
    }
}
