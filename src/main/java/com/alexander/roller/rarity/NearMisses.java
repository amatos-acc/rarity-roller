package com.alexander.roller.rarity;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import org.springframework.stereotype.Service;

import com.alexander.roller.roll.Roll;

/**
 * Finds the rare categories a roll missed by a single digit: "one digit off Jackpot,
 * 77,017.73 → 77,777.73". It tries every one-digit change to the roll (at most 8 digits ×
 * 9 other digits = 72 numbers) and checks each against every category's rule.
 *
 * <p>A change may not add or drop a digit: the first digit never becomes 0 (40,712 would
 * turn into 712), and the number must stay in range. The sign stays as it is.
 */
@Service
public class NearMisses {

    /**
     * One near miss.
     *
     * @param category the category the roll missed
     * @param roll     the number one digit away that would have matched
     * @param position which digit changes, counted like {@link RollFacts}: whole part, then
     *                 the two decimals, no sign, commas or point
     * @param digit    what that digit would have to be
     */
    public record NearMiss(Category category, Roll roll, int position, int digit) {}

    /**
     * A near miss only counts if the category is at least this rare (1 in this many rolls).
     * Commoner ones are hit all the time, so missing one isn't news.
     */
    static final double MIN_ONE_IN = 200;

    /**
     * Themes whose rules you mostly can't see change with one digit. 51,282,371 being one digit
     * off "divisible by 1,024" is true but means nothing to a player, so maths and divisibility
     * rules don't count as near misses, except the ones in {@link #SHOWN_MATH}. They never get
     * a build-up during the spin either.
     */
    static final Set<Theme> HIDDEN = EnumSet.of(Theme.MATH, Theme.DIVISIBILITY);

    /**
     * The maths rules a player can see one digit away after all (chosen 2027-01-02):
     * digit strings you can spot, lists of famous numbers, sums on the comma groups, and famous
     * numbers hidden in all the digits.
     */
    static final Set<String> SHOWN_MATH = Set.of(
            // Has these digits in it
            "first-primes", "gauss-sum", "square-start", "fibonacci-start",
            // Short lists of numbers you recognise on sight
            "power-of-ten", "power-of-ten-floor", "constant-digits", "power-of-two", "power-of-two-floor",
            "mersenne-number", "perfect-number", "factorial", "factorial-floor", "angle", "quarter-turns",
            "perfect-game", "platonic", "power-of-eleven", "fraction-cents", "taxicab",
            // Sums on the comma groups you can see
            "double-group", "half-group", "triple-group", "bridge", "cube-echo", "fibonacci-echo",
            "power-trio", "fibonacci-groups", "cents-squared", "square-then-cube", "cube-then-square",
            // A famous number hidden in all the digits: 10.24 → 1,024
            "hidden-power-of-two", "hidden-factorial", "hidden-perfect");

    /** True if this category never counts as a near miss. */
    static boolean hidden(Category c) {
        return HIDDEN.contains(c.theme()) && !SHOWN_MATH.contains(c.id());
    }

    private final List<Category> categories;
    private final Odds odds;

    public NearMisses(RarityEngine rarity) {
        this.categories = rarity.categories();
        this.odds = rarity.odds();
    }

    /**
     * The rarest categories this roll missed by one digit, rarest first, at most limit of
     * them. Each must be rarer than the roll's own rarest match (missing something
     * commoner than what you got isn't a near miss worth showing) and at least
     * {@link #MIN_ONE_IN}.
     */
    public List<NearMiss> find(Roll roll, RarityResult result, int limit) {
        double floor = Math.max(MIN_ONE_IN, result.best().oneIn());
        Set<Category> matched = new HashSet<>();
        for (RarityResult.Match m : result.matches()) matched.add(m.category());

        // Only the categories that could make the list are worth testing.
        List<Category> wanted = new ArrayList<>();
        for (Category c : categories) if (!matched.contains(c) && !hidden(c) && odds.oneIn(c) > floor) wanted.add(c);

        Map<Category, NearMiss> found = new LinkedHashMap<>();
        forEachNeighbour(roll, (neighbour, position, digit, facts) -> {
            for (Category c : wanted) {
                if (!found.containsKey(c) && c.matches(facts) && shows(c, facts, position)) {
                    found.put(c, new NearMiss(c, neighbour, position, digit));
                }
            }
        });
        // Rarest first, and one category per number: if 646,930.00 would be both Round ten
        // and Round five, only the rarer one is listed.
        Set<Roll> used = new HashSet<>();
        return found.values().stream()
                .sorted(Comparator.comparingDouble((NearMiss n) -> odds.oneIn(n.category())).reversed())
                .filter(n -> used.add(n.roll()))
                .limit(limit)
                .toList();
    }

    /**
     * The moment during the spin when something rare is decided: the reel at position
     * locks in and either completes the category (hit) or misses it by that one digit.
     * digit is the one the category needs there: for a hit, the digit that lands; for a
     * miss, the one it would have had to be. The build-up teases with it.
     */
    public record Suspense(Category category, int position, int digit, boolean hit) {}

    /**
     * How rare a category must be (1 in this many rolls) for its moment to be built up.
     * A miss needs a much rarer category than a hit, so that about one roll in nine gets a
     * build-up and about a third of those pay off. If almost every build-up missed, players
     * would learn to ignore them.
     */
    static final double SUSPENSE_HIT_ONE_IN = 300;
    static final double SUSPENSE_MISS_ONE_IN = 2_500;

    /**
     * The one moment worth building up during this roll's spin, if any. A rare match comes
     * first: the moment is the last digit it depends on, since the match is only settled
     * when that digit lands. Without one, the rarest near miss: the moment is the digit
     * that would have had to be different. Near misses are always rarer than the roll's best
     * match, so ranking purely by rarity would make every build-up a miss.
     */
    public Optional<Suspense> suspense(Roll roll, RarityResult result, List<NearMiss> misses) {
        RarityResult.Match best = result.best();
        if (best.oneIn() >= SUSPENSE_HIT_ONE_IN && !HIDDEN.contains(best.category().theme())) {
            int position = lastDigitNeeded(roll, best.category());
            if (position >= 0) {
                int digit = RollFacts.of(roll).digit(position);
                return Optional.of(new Suspense(best.category(), position, digit, true));
            }
        }
        return misses.stream()
                .filter(n -> !HIDDEN.contains(n.category().theme()))   // maths near misses: listed, never built up
                .filter(n -> odds.oneIn(n.category()) >= SUSPENSE_MISS_ONE_IN)
                .findFirst()   // misses come rarest first
                .map(n -> new Suspense(n.category(), n.position(), n.digit(), false));
    }

    /**
     * The last digit a match depends on: the furthest-right digit that its Why? highlights
     * and that would break the match if it were any different. -1 if there is none.
     */
    static int lastDigitNeeded(Roll roll, Category c) {
        java.util.Set<Integer> lookedAt = c.lookedAt(RollFacts.of(roll));
        int[] last = {-1};
        forEachNeighbour(roll, (neighbour, position, digit, facts) -> {
            boolean shown = lookedAt.contains(position);
            if (shown && position > last[0] && !c.matches(facts)) last[0] = position;
        });
        return last[0];
    }

    /**
     * Whether the changed digit visibly matters: the category's own Why? highlights it on the
     * new number. "Has 777 in it" highlights the 777, so a changed 7 counts; "a multiple of
     * 343" highlights nothing (the whole number is read at once), so it never counts, even
     * when one digit would make it true. A rule that reads every digit (Repdigit, Palindrome)
     * counts too: all its digits matter.
     */
    private static boolean shows(Category c, RollFacts facts, int position) {
        return c.lookedAt(facts).contains(position);
    }

    /** What to do with each number one digit away. */
    @FunctionalInterface
    interface NeighbourVisitor {
        void visit(Roll neighbour, int position, int digit, RollFacts facts);
    }

    /**
     * Calls the visitor once for every number one digit away from this roll. The facts
     * object is reused between calls (it is rebuilt for each number), so a visitor must not
     * keep it.
     */
    static void forEachNeighbour(Roll roll, NeighbourVisitor visitor) {
        RollFacts original = RollFacts.of(roll);
        int len = original.len();
        long abs = original.abs();
        boolean negative = roll.hundredths() < 0;
        RollFacts facts = new RollFacts();
        long place = 1;                                   // the place value of digit i, in hundredths
        for (int i = len - 1; i >= 0; i--, place *= 10) {
            int current = original.digit(i);
            for (int digit = 0; digit <= 9; digit++) {
                if (digit == current) continue;
                if (i == 0 && digit == 0 && len > 3) continue;   // a leading 0 would drop a digit
                long changed = abs + (digit - current) * place;
                if (changed > Roll.MAX) continue;
                facts.set(changed, negative);
                visitor.visit(new Roll(negative ? -changed : changed), i, digit, facts);
            }
        }
    }
}
