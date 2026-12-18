package com.alexander.roller.rarity;

import java.util.Comparator;
import java.util.List;

/**
 * How rare one roll is.
 *
 * @param matches    every category the roll belongs to, rarest first
 * @param best       the rarest of them; it decides the roll's tier
 * @param score      log10 of the best category's "1 in X" (1 in 1,000 → 3.0); higher is rarer
 * @param totalScore the scores of all matched categories added together; breaks ties in PvP
 * @param points     the points of all matched categories added together
 */
public record RarityResult(List<Match> matches, Match best, double score, double totalScore, long points) {

    /** One category a roll belongs to, with its odds and the points it is worth. */
    public record Match(Category category, double oneIn, Tier tier, long points) {}

    public Tier tier() {
        return best.tier();
    }

    /**
     * Orders rolls from least to most rare: first by the best category, then by the
     * combined score. Two rolls compare as equal only on a true tie (then PvP replays
     * the round).
     */
    public static final Comparator<RarityResult> BY_RARITY =
            Comparator.comparingDouble(RarityResult::score).thenComparingDouble(RarityResult::totalScore);
}
