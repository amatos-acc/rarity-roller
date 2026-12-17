package com.alexander.roller.rarity;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.IntStream;

import com.alexander.roller.roll.Roll;

/**
 * A one-off tool, not part of the website. It checks all 200,000,001 possible rolls
 * against every category, counts the exact number of matches, and saves the counts
 * to src/main/resources/odds.csv. The website reads that file to know each
 * category's odds and tier.
 *
 * <p>Run it after changing any category rule:
 * <pre>./mvnw -q compile && java -cp target/classes com.alexander.roller.rarity.OddsCalculator</pre>
 *
 * <p>Speed trick: most rules ignore the sign, so 5 and -5 always give the same answer.
 * For those, each size is checked once and counted twice.
 */
public final class OddsCalculator {

    /** Live categories are counted at this moment; their counts are the same at any moment. */
    public static final LocalDateTime REFERENCE_TIME = LocalDateTime.of(2026, 12, 17, 15, 56);

    private static final Path OUTPUT = Path.of("src/main/resources/odds.csv");

    /** Alexander's target number of categories per tier: {min, max}. */
    private static final Map<Tier, int[]> TARGETS = new EnumMap<>(Map.ofEntries(
            Map.entry(Tier.COMMON, new int[] {20, 30}),
            Map.entry(Tier.UNCOMMON, new int[] {15, 20}),
            Map.entry(Tier.UNUSUAL, new int[] {15, 20}),
            Map.entry(Tier.SCARCE, new int[] {10, 15}),
            Map.entry(Tier.RARE, new int[] {10, 15}),
            Map.entry(Tier.EXCEPTIONAL, new int[] {10, 15}),
            Map.entry(Tier.EPIC, new int[] {10, 15}),
            Map.entry(Tier.FABLED, new int[] {10, 15}),
            Map.entry(Tier.RELIC, new int[] {15, 20}),
            Map.entry(Tier.LEGENDARY, new int[] {20, 30}),
            Map.entry(Tier.PRIMORDIAL, new int[] {30, 50}),
            Map.entry(Tier.MYTHIC, new int[] {30, 50})));

    public static void main(String[] args) throws IOException {
        List<Category> cats = Categories.ALL;
        System.out.printf("Checking %d categories against %,d rolls...%n", cats.size(), Roll.OUTCOMES);

        boolean examplesOk = checkExamples(cats);
        if (args.length > 0 && args[0].equals("examples")) return;

        long start = System.nanoTime();
        NumberSets.warmUp();
        long[] counts = count(cats);
        System.out.printf("Done in %.1f s%n%n", (System.nanoTime() - start) / 1e9);

        report(cats, counts);
        write(cats, counts);
        if (!examplesOk) {
            System.out.println("\nWARNING: some examples do not match their category (see above).");
        }
    }

    /** Every category's example must match it; prints any that don't. */
    static boolean checkExamples(List<Category> cats) {
        boolean ok = true;
        for (Category c : cats) {
            RollFacts f = RollFacts.of(new Roll(c.exampleHundredths()), REFERENCE_TIME);
            if (!c.matches(f)) {
                System.out.printf("Example does not match: %s (%s) example %s%n", c.id(), c.name(), c.example());
                ok = false;
            }
        }
        return ok;
    }

    static long[] count(List<Category> cats) {
        int n = cats.size();
        int[] plain = IntStream.range(0, n).filter(i -> !cats.get(i).signAware()).toArray();
        int[] signed = IntStream.range(0, n).filter(i -> cats.get(i).signAware()).toArray();

        int chunks = 1_000;
        long size = Roll.MAX + 1; // sizes 0 .. 100,000,000 in hundredths
        long per = (size + chunks - 1) / chunks;

        return IntStream.range(0, chunks).parallel().mapToObj(chunk -> {
            long[] local = new long[n];
            RollFacts f = new RollFacts();
            long from = chunk * per;
            long to = Math.min(size, from + per);
            for (long abs = from; abs < to; abs++) {
                f.set(abs, false, REFERENCE_TIME);
                long weight = abs == 0 ? 1 : 2;
                for (int i : plain) {
                    if (cats.get(i).matches(f)) local[i] += weight;
                }
                for (int i : signed) {
                    if (cats.get(i).matches(f)) local[i]++;
                }
                if (abs != 0) {
                    f.setNegative(true);
                    for (int i : signed) {
                        if (cats.get(i).matches(f)) local[i]++;
                    }
                }
            }
            return local;
        }).reduce(new long[n], (a, b) -> {
            long[] sum = new long[n];
            for (int i = 0; i < n; i++) sum[i] = a[i] + b[i];
            return sum;
        });
    }

    static void report(List<Category> cats, long[] counts) {
        List<Integer> order = new ArrayList<>();
        for (int i = 0; i < cats.size(); i++) order.add(i);
        order.sort(Comparator.comparingLong(i -> -counts[i]));

        Map<Tier, Integer> perTier = new EnumMap<>(Tier.class);
        Tier current = null;
        for (int i : order) {
            double oneIn = counts[i] == 0 ? Double.POSITIVE_INFINITY : (double) Roll.OUTCOMES / counts[i];
            Tier t = Tier.forOneIn(oneIn);
            if (t != current) {
                System.out.printf("%n== %s ==%n", t.label());
                current = t;
            }
            perTier.merge(t, 1, Integer::sum);
            System.out.printf(Locale.US, "  1 in %,15.1f  %,12d  %-28s %s%n", oneIn, counts[i], cats.get(i).id(),
                    counts[i] == 0 ? "  <-- NEVER MATCHES" : "");
        }

        System.out.println("\nTier          Count  Target");
        int total = 0;
        for (Tier t : Tier.values()) {
            int c = perTier.getOrDefault(t, 0);
            int[] target = TARGETS.get(t);
            String flag = c < target[0] ? "  too few" : c > target[1] ? "  too many" : "";
            System.out.printf("%-12s %5d  %d-%d%s%n", t.label(), c, target[0], target[1], flag);
            total += c;
        }
        System.out.printf("%-12s %5d  200-300%n", "Total", total);
    }

    static void write(List<Category> cats, long[] counts) throws IOException {
        StringBuilder sb = new StringBuilder("# Exact number of rolls (out of 200,000,001) matching each category.\n");
        sb.append("# Generated by OddsCalculator; do not edit by hand.\n");
        sb.append("id,count\n");
        for (int i = 0; i < cats.size(); i++) sb.append(cats.get(i).id()).append(',').append(counts[i]).append('\n');
        Files.writeString(OUTPUT, sb.toString());
        System.out.println("\nWrote " + OUTPUT);
    }
}
