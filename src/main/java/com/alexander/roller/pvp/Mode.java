package com.alexander.roller.pvp;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.ToLongFunction;

import com.alexander.roller.api.RollController.CategoryView;
import com.alexander.roller.api.RollController.RollResponse;
import com.alexander.roller.rarity.Points;

/**
 * The PvP game modes. Every mode plays the same way (everyone rolls, the cards reveal
 * together, one player takes the round); they differ only in who takes it, which is what
 * {@link #winners} decides.
 *
 * <p>An enum can carry fields and methods like a class. Each constant here is one object,
 * created once, so {@code Mode.LIMBO} is always the same Limbo.
 */
public enum Mode {
    CLASSIC("Classic Duel", "More points wins the round."),
    LIMBO("Limbo", "Fewest points wins the round. Bad luck is good luck!"),
    BOUNTY("Category Bounty", "Match the bounty category to win the round. If nobody does, more points wins.");

    private final String label;
    private final String rules;

    Mode(String label, String rules) {
        this.label = label;
        this.rules = rules;
    }

    public String label() {
        return label;
    }

    public String rules() {
        return rules;
    }

    /**
     * Who takes the round: the player ids with the best roll. Usually that is one player;
     * an exact tie on points gives several, which the room settles with a sudden-death roll.
     *
     * @param rolls  each player's roll this round, by player id
     * @param bounty the bounty category (only Category Bounty uses it)
     */
    public List<String> winners(Map<String, RollResponse> rolls, CategoryView bounty) {
        // Points as whole ten-thousandths, so two equal totals always compare as exactly equal.
        ToLongFunction<String> points = id -> Math.round(rolls.get(id).points() * Points.SCALE);
        List<String> field = List.copyOf(rolls.keySet());
        if (this == BOUNTY) {
            List<String> hunters = field.stream().filter(id -> hits(rolls.get(id), bounty)).toList();
            if (!hunters.isEmpty()) field = hunters;   // only bounty matchers compete for the round
        }
        long best = this == LIMBO
                ? field.stream().mapToLong(points).min().orElseThrow()
                : field.stream().mapToLong(points).max().orElseThrow();
        return field.stream().filter(id -> points.applyAsLong(id) == best).toList();
    }

    /**
     * The order the cards open in at the reveal: the worst roll for this mode first, the
     * winner last. It ranks rolls exactly as {@link #winners} does, so the winners always
     * end up together at the end.
     */
    public List<String> revealOrder(Map<String, RollResponse> rolls, CategoryView bounty) {
        Comparator<String> byPoints = Comparator.comparingLong(id -> Math.round(rolls.get(id).points() * Points.SCALE));
        Comparator<String> worstFirst = this == LIMBO ? byPoints.reversed() : byPoints;
        if (this == BOUNTY) {
            // Bounty hunters beat everyone else, so they open after everyone else.
            worstFirst = Comparator.comparing((String id) -> hits(rolls.get(id), bounty)).thenComparing(worstFirst);
        }
        return rolls.keySet().stream().sorted(worstFirst).toList();
    }

    /** Whether a roll matches the bounty category. */
    static boolean hits(RollResponse roll, CategoryView bounty) {
        return bounty != null && roll.matches().stream().anyMatch(c -> c.id().equals(bounty.id()));
    }
}
