package com.alexander.roller.rarity;

import java.util.function.Predicate;

/**
 * One rarity category: a name, a short explanation, an example roll that matches,
 * and the rule (a lambda) that decides whether a roll belongs.
 *
 * @param id         stable identifier used in odds.csv and the API, e.g. "hat-trick"
 * @param theme      which group it is listed under
 * @param name       what players see, e.g. "Hat trick"
 * @param description one line on what it takes, e.g. "Three of the same digit in a row"
 * @param example    a roll that matches, written as a player would, e.g. "4,555.12"
 * @param signAware  true if the rule looks at the sign; false means 5 and -5 always
 *                   get the same answer, which lets the odds calculator check each
 *                   size once instead of twice
 * @param rule       the test itself
 * @param explainer  writes the steps that show why a roll fits (or doesn't); see {@link Why}
 */
public record Category(
        String id,
        Theme theme,
        String name,
        String description,
        String example,
        boolean signAware,
        Predicate<RollFacts> rule,
        Explainer explainer) {

    public boolean matches(RollFacts facts) {
        return rule.test(facts);
    }

    /**
     * Why this roll does or doesn't belong, step by step. The explainer writes the steps;
     * the verdict always comes from {@link #matches}, the same rule that scores the roll.
     */
    public Explanation explain(RollFacts facts) {
        Explainer.Steps steps = new Explainer.Steps();
        explainer.explain(facts, steps);
        return new Explanation(matches(facts), steps.lines(), steps.marked(facts.len()), steps.other(), description,
                steps.stepMarks(), steps.more(),
                steps.need(), steps.has());
    }

    /**
     * The digits this category's rule looks at for this roll, all of them included. Unlike
     * {@link Explanation#marked()}, which drops the highlight when every digit would be lit,
     * this keeps them: Repdigit on 1,111,111.11 looks at every digit.
     */
    public java.util.Set<Integer> lookedAt(RollFacts facts) {
        Explainer.Steps steps = new Explainer.Steps();
        explainer.explain(facts, steps);
        return steps.lookedAt();
    }

    /** The example as hundredths: "-1,234.56" → -123456. */
    public long exampleHundredths() {
        return parse(example);
    }

    public static long parse(String text) {
        String s = text.replace(",", "").trim();
        boolean neg = s.startsWith("-");
        if (neg) s = s.substring(1);
        String[] parts = s.split("\\.");
        long whole = Long.parseLong(parts[0]);
        long dec = parts.length > 1 ? Long.parseLong((parts[1] + "0").substring(0, 2)) : 0;
        long v = whole * 100 + dec;
        return neg ? -v : v;
    }
}
