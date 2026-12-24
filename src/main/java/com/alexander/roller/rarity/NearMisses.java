package com.alexander.roller.rarity;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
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
     * Themes whose rules you can't see change with one digit. 51,282,371 being one digit off
     * "divisible by 1,024" is true but means nothing to a player, so maths and divisibility
     * rules never count as near misses.
     */
    static final Set<Theme> HIDDEN = EnumSet.of(Theme.MATH, Theme.DIVISIBILITY);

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
        for (Category c : categories) if (!matched.contains(c) && !HIDDEN.contains(c.theme()) && odds.oneIn(c) > floor) wanted.add(c);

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
     * Whether the changed digit visibly matters: the category's own Why? highlights it on the
     * new number. "Has 777 in it" highlights the 777, so a changed 7 counts; "a multiple of
     * 343" highlights nothing (the whole number is read at once), so it never counts, even
     * when one digit would make it true.
     */
    private static boolean shows(Category c, RollFacts facts, int position) {
        Explanation why = c.explain(facts);
        return why.marked().contains(position) || why.other().contains(position);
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
