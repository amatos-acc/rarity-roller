package com.alexander.roller.rarity;

import java.util.Comparator;
import java.util.List;

/**
 * How rare one roll is.
 *
 * @param matches    every category the roll belongs to, rarest first
 * @param best       the rarest of them
 * @param pointsHundredths the matched categories' points combined with diminishing
 *                   returns ({@link Points}: rarest in full, then 1/2, 1/4, ...), in
 *                   hundredths of a point (36.41 points → 3641)
 * @param tier       the roll's tier, from its points (the "even steps" in {@link Tier})
 * @param oneIn      how rare a roll this good is: 1 in this many rolls score at least
 *                   as many points
 * @param bottomOneIn how rare a roll this bad is: 1 in this many rolls score as few
 *                   points or fewer (used for the bad tiers)
 * @param score      log10 of the best category's "1 in X" (1 in 1,000 → 3.0); higher is rarer
 * @param totalScore the scores of all matched categories added together; breaks ties
 */
public record RarityResult(List<Match> matches, Match best, long pointsHundredths, Tier tier, double oneIn,
                           double bottomOneIn, double score, double totalScore) {

    /** One category a roll belongs to, with its odds, its own tier and its points (in hundredths). */
    public record Match(Category category, double oneIn, Tier tier, long pointsHundredths) {
        public double points() {
            return pointsHundredths / 100.0;
        }
    }

    /** The roll's points as a decimal number, for showing: 36.41. */
    public double points() {
        return pointsHundredths / 100.0;
    }

    /**
     * Orders rolls from least to most rare by their best category, then by the combined
     * score. Two rolls compare as equal only on a true tie. (PvP's win rule is decided
     * in Stage 4.)
     */
    public static final Comparator<RarityResult> BY_RARITY =
            Comparator.comparingDouble(RarityResult::score).thenComparingDouble(RarityResult::totalScore);
}
