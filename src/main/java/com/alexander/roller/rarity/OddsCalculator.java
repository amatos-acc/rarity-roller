package com.alexander.roller.rarity;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.IntStream;

import com.alexander.roller.roll.Roll;

/**
 * A one-off tool, not part of the website. It checks all 400,000,001 possible rolls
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

    private static final Path OUTPUT = Path.of("src/main/resources/odds.csv");

    /**
     * Alexander's target number of categories per tier: {min, max}. With even steps every
     * tier gets the same target, 45 to 60 categories (720 to 960 in total).
     */
    private static final Map<Tier, int[]> TARGETS = new EnumMap<>(Tier.class);
    static {
        for (Tier t : Tier.values()) {
            if (t.isCategoryTier()) TARGETS.put(t, new int[] {35, 100}); // 35 to 100 categories (cap raised from 70, 2026-12-31)
        }
    }

    /** Two categories sharing at least this share of their rolls are reported as near-duplicates. */
    private static final double NEAR_DUPLICATE = 0.9;

    /** Only categories at least this rare (1 in 10) are compared pair by pair, to keep it fast. */
    private static final long PAIR_CHECK_MAX_COUNT = Roll.OUTCOMES / 10;

    /** The exact count of every category, plus a fingerprint of exactly which rolls it matches. */
    record Counts(long[] counts, long[] fingerprints) {}

    public static void main(String[] args) throws IOException {
        List<Category> cats = Categories.ALL;
        System.out.printf("Checking %d categories against %,d rolls...%n", cats.size(), Roll.OUTCOMES);

        boolean examplesOk = checkExamples(cats);
        if (args.length > 0 && args[0].equals("examples")) return;

        long start = System.nanoTime();
        NumberSets.warmUp();
        Counts result = count(cats);
        long[] counts = result.counts();
        System.out.printf("Done in %.1f s%n%n", (System.nanoTime() - start) / 1e9);

        report(cats, counts);
        boolean duplicatesOk = checkDuplicates(cats, result);
        write(cats, counts);
        if (!duplicatesOk) {
            System.out.println("\nWARNING: some categories match the same rolls (see above).");
        }
        if (!examplesOk) {
            System.out.println("\nWARNING: some examples do not match their category (see above).");
        }
    }

    /** Every category's example must match it; prints any that don't. */
    static boolean checkExamples(List<Category> cats) {
        boolean ok = true;
        for (Category c : cats) {
            if (Math.abs(c.exampleHundredths()) > Roll.MAX) {
                System.out.printf("Example out of range: %s (%s) example %s%n", c.id(), c.name(), c.example());
                ok = false;
                continue;
            }
            RollFacts f = RollFacts.of(new Roll(c.exampleHundredths()));
            if (!c.matches(f)) {
                System.out.printf("Example does not match: %s (%s) example %s%n", c.id(), c.name(), c.example());
                ok = false;
            }
        }
        return ok;
    }

    /**
     * Scrambles a roll into a random-looking 64-bit number (the "SplitMix64" mixer).
     * Adding these up over every roll a category matches gives its fingerprint: two
     * categories get the same fingerprint only if they match exactly the same rolls.
     */
    static long mix(long x) {
        x += 0x9E3779B97F4A7C15L;
        x = (x ^ (x >>> 30)) * 0xBF58476D1CE4E5B9L;
        x = (x ^ (x >>> 27)) * 0x94D049BB133111EBL;
        return x ^ (x >>> 31);
    }

    static Counts count(List<Category> cats) {
        return count(cats, 0, Roll.MAX + 1); // sizes 0 .. 200,000,000 in hundredths
    }

    /**
     * Counts the rolls whose size (in hundredths) is at least {@code first} and below {@code end},
     * both signs. RangeReport uses it to count the old range and the new outer part separately.
     */
    static Counts count(List<Category> cats, long first, long end) {
        int n = cats.size();
        int[] plain = IntStream.range(0, n).filter(i -> !cats.get(i).signAware()).toArray();
        int[] signed = IntStream.range(0, n).filter(i -> cats.get(i).signAware()).toArray();

        int chunks = 1_000;
        long size = end - first;
        long per = (size + chunks - 1) / chunks;

        return IntStream.range(0, chunks).parallel().mapToObj(chunk -> {
            long[] local = new long[n];
            long[] prints = new long[n];
            RollFacts f = new RollFacts();
            long from = first + chunk * per;
            long to = Math.min(end, from + per);
            for (long abs = from; abs < to; abs++) {
                f.set(abs, false);
                long weight = abs == 0 ? 1 : 2;
                long plus = mix(abs);
                long both = abs == 0 ? plus : plus + mix(-abs);
                for (int i : plain) {
                    if (cats.get(i).matches(f)) {
                        local[i] += weight;
                        prints[i] += both;
                    }
                }
                for (int i : signed) {
                    if (cats.get(i).matches(f)) {
                        local[i]++;
                        prints[i] += plus;
                    }
                }
                if (abs != 0) {
                    f.setNegative(true);
                    long minus = mix(-abs);
                    for (int i : signed) {
                        if (cats.get(i).matches(f)) {
                            local[i]++;
                            prints[i] += minus;
                        }
                    }
                }
            }
            return new Counts(local, prints);
        }).reduce(new Counts(new long[n], new long[n]), (a, b) -> {
            long[] sum = new long[n];
            long[] prints = new long[n];
            for (int i = 0; i < n; i++) {
                sum[i] = a.counts()[i] + b.counts()[i];
                prints[i] = a.fingerprints()[i] + b.fingerprints()[i];
            }
            return new Counts(sum, prints);
        });
    }

    /**
     * Reports ids or names used twice, categories that match exactly the same rolls (same fingerprint), and
     * pairs of rarer categories that share at least 90% of their rolls. Returns false
     * if any were found.
     */
    static boolean checkDuplicates(List<Category> cats, Counts result) {
        long[] counts = result.counts();
        long[] prints = result.fingerprints();
        boolean ok = true;
        System.out.println("\nDuplicate check");

        // 0. The same id or the same name used twice.
        Map<String, Integer> ids = new java.util.HashMap<>();
        Map<String, Integer> names = new java.util.HashMap<>();
        for (int i = 0; i < cats.size(); i++) {
            Integer before = ids.put(cats.get(i).id(), i);
            if (before != null) {
                ok = false;
                System.out.println("  Same id twice: " + cats.get(i).id());
            }
            before = names.put(cats.get(i).name().toLowerCase(Locale.ROOT), i);
            if (before != null) {
                ok = false;
                System.out.println("  Same name twice: " + cats.get(i).name() + " (" + cats.get(before).id()
                        + " and " + cats.get(i).id() + ")");
            }
        }

        // 1. Exact duplicates: same count and same fingerprint.
        Map<String, List<Integer>> byPrint = new java.util.HashMap<>();
        for (int i = 0; i < cats.size(); i++) {
            byPrint.computeIfAbsent(counts[i] + ":" + prints[i], k -> new ArrayList<>()).add(i);
        }
        for (List<Integer> same : byPrint.values()) {
            if (same.size() > 1) {
                ok = false;
                System.out.println("  Same rolls exactly: " + same.stream().map(i -> cats.get(i).id()).toList());
            }
        }

        // 2. Near-duplicates among the rarer categories: count the rolls each pair shares.
        int[] rare = IntStream.range(0, cats.size()).filter(i -> counts[i] <= PAIR_CHECK_MAX_COUNT).toArray();
        long[][] shared = sharedRolls(cats, rare);
        for (int a = 0; a < rare.length; a++) {
            for (int b = a + 1; b < rare.length; b++) {
                long both = shared[a][b];
                long bigger = Math.max(counts[rare[a]], counts[rare[b]]);
                if (both > 0 && both >= NEAR_DUPLICATE * bigger && both < bigger) {
                    ok = false;
                    System.out.printf(Locale.US, "  Near-duplicates (%.0f%% of rolls shared): %s and %s%n",
                            100.0 * both / bigger, cats.get(rare[a]).id(), cats.get(rare[b]).id());
                }
            }
        }
        if (ok) System.out.println("  No duplicates or near-duplicates.");
        return ok;
    }

    /** shared[a][b] = how many rolls match both rare[a] and rare[b]. */
    static long[][] sharedRolls(List<Category> cats, int[] rare) {
        int m = rare.length;
        int[] plain = IntStream.range(0, m).filter(k -> !cats.get(rare[k]).signAware()).toArray();
        int[] signed = IntStream.range(0, m).filter(k -> cats.get(rare[k]).signAware()).toArray();
        int chunks = Runtime.getRuntime().availableProcessors() * 2;
        long size = Roll.MAX + 1;
        long per = (size + chunks - 1) / chunks;

        return IntStream.range(0, chunks).parallel().mapToObj(chunk -> {
            long[][] local = new long[m][m];
            int[] hit = new int[m];
            RollFacts f = new RollFacts();
            long from = chunk * per;
            long to = Math.min(size, from + per);
            for (long abs = from; abs < to; abs++) {
                f.set(abs, false);
                int plainHits = 0;
                for (int k : plain) if (cats.get(rare[k]).matches(f)) hit[plainHits++] = k;
                // The positive roll (and 0.00).
                int hits = plainHits;
                for (int k : signed) if (cats.get(rare[k]).matches(f)) hit[hits++] = k;
                addPairs(local, hit, hits);
                if (abs != 0) {
                    // The negative roll: same sign-free matches, its own signed ones.
                    f.setNegative(true);
                    hits = plainHits;
                    for (int k : signed) if (cats.get(rare[k]).matches(f)) hit[hits++] = k;
                    addPairs(local, hit, hits);
                }
            }
            return local;
        }).reduce(new long[m][m], (a, b) -> {
            long[][] sum = new long[m][m];
            for (int i = 0; i < m; i++) for (int j = 0; j < m; j++) sum[i][j] = a[i][j] + b[i][j];
            return sum;
        });
    }

    private static void addPairs(long[][] shared, int[] hit, int hits) {
        for (int x = 0; x < hits; x++) {
            for (int y = x + 1; y < hits; y++) {
                int a = Math.min(hit[x], hit[y]);
                int b = Math.max(hit[x], hit[y]);
                shared[a][b]++;
            }
        }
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
            if (!t.isCategoryTier()) continue;   // bad and roll-only tiers hold no categories
            int c = perTier.getOrDefault(t, 0);
            int[] target = TARGETS.get(t);
            String flag = c < target[0] ? "  too few" : c > target[1] ? "  too many" : "";
            System.out.printf("%-12s %5d  %d-%d%s%n", t.label(), c, target[0], target[1], flag);
            total += c;
        }
        int min = TARGETS.values().stream().mapToInt(t -> t[0]).sum();
        int max = TARGETS.values().stream().mapToInt(t -> t[1]).sum();
        System.out.printf("%-12s %5d  %d-%d%n", "Total", total, min, max);
    }

    static void write(List<Category> cats, long[] counts) throws IOException {
        StringBuilder sb = new StringBuilder(String.format(Locale.US, "# Exact number of rolls (out of %,d) matching each category.%n", Roll.OUTCOMES));
        sb.append("# Generated by OddsCalculator; do not edit by hand.\n");
        sb.append("id,count\n");
        for (int i = 0; i < cats.size(); i++) sb.append(cats.get(i).id()).append(',').append(counts[i]).append('\n');
        Files.writeString(OUTPUT, sb.toString());
        System.out.println("\nWrote " + OUTPUT);
    }
}
