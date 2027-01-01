package com.alexander.roller.rarity;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import com.alexander.roller.roll.Roll;

/**
 * A one-off tool, like {@link OddsCalculator}: it measures what a wider roll range would do
 * to every category, without changing the game. It writes a report to target/range-report.md
 * and changes nothing the website reads.
 *
 * <p>Run it with the wider range as a setting, for example ±5,000,000.00:
 * <pre>./mvnw -q compile && java -Droller.maxWhole=5000000 -cp target/classes com.alexander.roller.rarity.RangeReport</pre>
 *
 * <p>It counts the rolls in two parts:
 * <ul>
 *   <li>the old range (sizes up to 1,000,000.00), which must give exactly the counts in
 *       odds.csv, a check that nothing about the categories changed;</li>
 *   <li>the new outer part (sizes above 1,000,000.00), which shows how each category behaves
 *       on the bigger numbers.</li>
 * </ul>
 * The two added together give each category's odds on the new range.
 *
 * <p>Written for Stage 1 of the range change, when the game still used ±1,000,000.00 and
 * odds.csv held that range's counts. Since Stage 2 odds.csv is for ±5,000,000.00, so the
 * "old range" check no longer matches; the tool is kept as a record of how it was measured.
 */
public final class RangeReport {

    /** The game's current range: sizes up to 1,000,000.00, in hundredths. */
    private static final long OLD_MAX = 100_000_000L;
    private static final long OLD_OUTCOMES = 2 * OLD_MAX + 1;

    private static final Path ODDS = Path.of("src/main/resources/odds.csv");
    private static final Path OUTPUT = Path.of("target/range-report.md");

    /** Tiers more than this many steps apart (each step is 2 times rarer) are flagged. */
    private static final int BIG_MOVE = 3;

    /** One category, measured on both ranges. */
    record Row(Category cat, long oldCount, long newCount, long outerCount, Tier oldTier, Tier newTier,
               int steps, List<String> flags) {

        double oldOneIn() { return oneIn(OLD_OUTCOMES, oldCount); }

        double newOneIn() { return oneIn(Roll.OUTCOMES, newCount); }

        /** The share of rolls it matches in the old range and in the new outer part. */
        double oldShare() { return (double) oldCount / OLD_OUTCOMES; }

        double outerShare() { return (double) outerCount / (Roll.OUTCOMES - OLD_OUTCOMES); }
    }

    public static void main(String[] args) throws IOException {
        if (Roll.MAX <= OLD_MAX) {
            System.out.println("Give the wider range as a setting, like: java -Droller.maxWhole=5000000 ...");
            return;
        }
        List<Category> cats = Categories.ALL;
        Map<String, Long> old = readOldCounts();
        System.out.printf("Measuring %d categories on ±%,d.00 (%,d rolls)...%n", cats.size(), Roll.MAX_WHOLE, Roll.OUTCOMES);

        long start = System.nanoTime();
        NumberSets.warmUp();
        System.out.printf("  number tables ready in %.0f s%n", seconds(start));
        OddsCalculator.Counts inner = OddsCalculator.count(cats, 0, OLD_MAX + 1);
        System.out.printf("  old range counted in %.0f s%n", seconds(start));
        OddsCalculator.Counts outer = OddsCalculator.count(cats, OLD_MAX + 1, Roll.MAX + 1);
        System.out.printf("  outer part counted in %.0f s%n", seconds(start));

        // Check 1: the old range must give exactly the old counts.
        List<String> mismatches = new ArrayList<>();
        for (int i = 0; i < cats.size(); i++) {
            Long before = old.get(cats.get(i).id());
            if (before == null || before != inner.counts()[i]) {
                mismatches.add(cats.get(i).id() + " (odds.csv " + before + ", recount " + inner.counts()[i] + ")");
            }
        }

        List<Row> rows = new ArrayList<>();
        for (int i = 0; i < cats.size(); i++) {
            rows.add(measure(cats.get(i), inner.counts()[i], outer.counts()[i]));
        }

        // Check 2: exact duplicates on the new range (same rolls, found by fingerprint).
        Map<String, List<String>> byPrint = new HashMap<>();
        for (int i = 0; i < cats.size(); i++) {
            long count = inner.counts()[i] + outer.counts()[i];
            long print = inner.fingerprints()[i] + outer.fingerprints()[i];
            byPrint.computeIfAbsent(count + ":" + print, k -> new ArrayList<>()).add(cats.get(i).name());
        }
        List<List<String>> duplicates = byPrint.values().stream().filter(l -> l.size() > 1).toList();

        String report = write(rows, mismatches, duplicates, seconds(start));
        Files.createDirectories(OUTPUT.getParent());
        Files.writeString(OUTPUT, report);
        System.out.println(report.substring(0, report.indexOf("## Flagged")));
        System.out.println("Full report: " + OUTPUT.toAbsolutePath());
    }

    static Row measure(Category c, long oldCount, long outerCount) {
        long newCount = oldCount + outerCount;
        Tier oldTier = Tier.forOneIn(oneIn(OLD_OUTCOMES, oldCount));
        Tier newTier = Tier.forOneIn(oneIn(Roll.OUTCOMES, newCount));
        int steps = newTier.ordinal() - oldTier.ordinal();
        List<String> flags = new ArrayList<>();
        double oldShare = (double) oldCount / OLD_OUTCOMES;
        double outerShare = (double) outerCount / (Roll.OUTCOMES - OLD_OUTCOMES);
        if (newCount == 0) flags.add("never matches");
        else if (outerCount == 0) flags.add("never matches above 1,000,000");
        if (outerShare >= 0.99 && oldShare < 0.5) flags.add("matches almost every roll above 1,000,000");
        if (Math.abs(steps) >= BIG_MOVE) flags.add((steps > 0 ? "much rarer" : "much more common") + " (" + Math.abs(steps) + " tiers)");
        if (c.description().matches(".*(1,000,000|999,99|million).*")) flags.add("description mentions the old range");
        return new Row(c, oldCount, newCount, outerCount, oldTier, newTier, steps, flags);
    }

    static String write(List<Row> rows, List<String> mismatches, List<List<String>> duplicates, double secs) {
        StringBuilder out = new StringBuilder();
        out.append(String.format(Locale.US, "# Range report: ±1,000,000.00 → ±%,d.00%n%n", Roll.MAX_WHOLE));
        out.append(String.format(Locale.US, "%d categories, %,d rolls instead of %,d. Counted in %.0f s.%n%n",
                rows.size(), Roll.OUTCOMES, OLD_OUTCOMES, secs));

        out.append("## Checks\n\n");
        out.append(mismatches.isEmpty()
                ? "- Old range recount matches odds.csv exactly ✓\n"
                : "- Old range recount differs from odds.csv for " + mismatches.size() + ": " + String.join(", ", mismatches) + "\n");
        out.append(duplicates.isEmpty()
                ? "- No exact duplicates on the new range ✓\n"
                : "- Exact duplicates on the new range: " + duplicates + "\n");

        // How many categories each tier gets, before and after. The target is 45 to 60.
        Map<Tier, int[]> tally = new EnumMap<>(Tier.class);
        for (Tier t : Tier.values()) if (t.isCategoryTier()) tally.put(t, new int[2]);
        for (Row r : rows) {
            tally.get(r.oldTier())[0]++;
            tally.get(r.newTier())[1]++;
        }
        out.append("\n## Categories per tier (target 35 to 100)\n\n| Tier | 1 in up to | Now | New range | |\n|---|---|---|---|---|\n");
        for (Map.Entry<Tier, int[]> e : tally.entrySet()) {
            int now = e.getValue()[0], next = e.getValue()[1];
            String mark = next < 35 ? "too few" : next > 100 ? "too many" : "";
            out.append(String.format(Locale.US, "| %s | %s | %d | %d | %s |%n", e.getKey().label(),
                    e.getKey() == Tier.MYTHIC ? "∞" : String.format(Locale.US, "%,.0f", e.getKey().maxOneIn()), now, next, mark));
        }

        long moved = rows.stream().filter(r -> r.steps() != 0).count();
        long rarer = rows.stream().filter(r -> r.steps() > 0).count();
        out.append(String.format(Locale.US, "%n%d categories change tier: %d rarer, %d more common. %d keep their tier.%n",
                moved, rarer, moved - rarer, rows.size() - moved));

        List<Row> flagged = rows.stream().filter(r -> !r.flags().isEmpty())
                .sorted(Comparator.comparing((Row r) -> r.flags().get(0)).thenComparing(r -> -Math.abs(r.steps()))).toList();
        out.append(String.format(Locale.US, "%n## Flagged (%d)%n%n", flagged.size()));
        out.append("Share = how many rolls match, in the old range and in the new outer part (whole part above 1,000,000).\n\n");
        table(out, flagged, true);

        out.append(String.format(Locale.US, "%n## Every category (%d)%n%n", rows.size()));
        table(out, rows.stream().sorted(Comparator.comparing((Row r) -> r.cat().theme().ordinal())
                .thenComparing(r -> r.cat().name())).toList(), false);
        return out.toString();
    }

    private static void table(StringBuilder out, List<Row> rows, boolean withFlags) {
        out.append("| Category | Theme | Now | New range | Tier now → new | Share: old / outer |" + (withFlags ? " Why flagged |" : "") + "\n");
        out.append("|---|---|---|---|---|---|" + (withFlags ? "---|" : "") + "\n");
        for (Row r : rows) {
            out.append(String.format(Locale.US, "| %s | %s | 1 in %s | 1 in %s | %s → %s | %s / %s |",
                    r.cat().name(), r.cat().theme().label(), odds(r.oldOneIn()), odds(r.newOneIn()),
                    r.oldTier().label(), r.newTier().label(), percent(r.oldShare()), percent(r.outerShare())));
            if (withFlags) out.append(' ').append(String.join("; ", r.flags())).append(" |");
            out.append('\n');
        }
    }

    private static Map<String, Long> readOldCounts() throws IOException {
        Map<String, Long> map = new HashMap<>();
        for (String line : Files.readAllLines(ODDS)) {
            if (line.isBlank() || line.startsWith("#") || line.startsWith("id,")) continue;
            String[] parts = line.split(",");
            map.put(parts[0], Long.parseLong(parts[1]));
        }
        return map;
    }

    private static double oneIn(long outcomes, long count) {
        return count == 0 ? Double.POSITIVE_INFINITY : (double) outcomes / count;
    }

    private static String odds(double oneIn) {
        if (Double.isInfinite(oneIn)) return "never";
        return oneIn < 10 ? String.format(Locale.US, "%.1f", oneIn) : String.format(Locale.US, "%,.0f", oneIn);
    }

    private static String percent(double share) {
        if (share == 0) return "0%";
        if (share >= 0.01) return String.format(Locale.US, "%.1f%%", 100 * share);
        return String.format(Locale.US, "%.2g%%", 100 * share);
    }

    private static double seconds(long start) {
        return (System.nanoTime() - start) / 1e9;
    }
}
