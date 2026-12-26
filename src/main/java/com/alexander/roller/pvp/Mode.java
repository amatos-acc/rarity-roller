package com.alexander.roller.pvp;

import java.util.Comparator;
import java.util.List;
import java.util.Map;

import com.alexander.roller.api.RollController.CategoryView;
import com.alexander.roller.api.RollController.RollResponse;
import com.alexander.roller.rarity.Points;

/**
 * The PvP game modes. Every round plays the same way (everyone rolls, the cards reveal
 * together, the round is decided for one player); the modes differ in how rolls are ranked
 * ({@link #order}), and a few change the round or the match around it:
 * <ul>
 *   <li>Double or Nothing lets each player keep their first roll or reroll once;</li>
 *   <li>Last One Standing knocks out the worst roll each round until one player is left;</li>
 *   <li>Wildcard plays a random one of the per-round modes each round.</li>
 * </ul>
 *
 * <p>An enum can carry fields and methods like a class. Each constant here is one object,
 * created once, so {@code Mode.LIMBO} is always the same Limbo.
 */
public enum Mode {
    CLASSIC("Classic Duel", "More points wins the round."),
    LIMBO("Limbo", "Fewest points wins the round. Bad luck is good luck!"),
    BOUNTY("Category Bounty", "Match the bounty category to win the round. If nobody does, more points wins."),
    SHOWSTOPPER("Showstopper", "Your single rarest category wins the round, not your total. If those tie, more points wins."),
    GAMBLE("Double or Nothing", "See your roll in secret, then keep it or reroll once. A reroll is final, even if it's worse. More points wins."),
    ELIMINATION("Last One Standing", "Every round the fewest points is knocked out. The last player left wins the match."),
    WILDCARD("Wildcard", "Every round is a surprise: Classic, Limbo, Bounty, Showstopper or Double or Nothing.");

    /** The modes a Wildcard round can turn out to be: the ones that are about a single round. */
    public static final List<Mode> WILD = List.of(CLASSIC, LIMBO, BOUNTY, SHOWSTOPPER, GAMBLE);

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

    /** How many players a match needs: knocking players out needs at least three. */
    public int minPlayers() {
        return this == ELIMINATION ? 3 : 2;
    }

    /**
     * How this mode ranks rolls, from the one the round is least about to the one it is decided
     * for. In most modes that is the round's winner; in Last One Standing it is the player
     * knocked out (the fewest points, ranked like Limbo).
     *
     * @param bounty the bounty category (only Category Bounty uses it)
     */
    public Comparator<RollResponse> order(CategoryView bounty) {
        // Points as whole hundredths, so two equal totals always compare as exactly equal.
        Comparator<RollResponse> byPoints = Comparator.comparingLong(r -> Math.round(r.points() * Points.SCALE));
        return switch (this) {
            case CLASSIC, GAMBLE -> byPoints;
            case LIMBO, ELIMINATION -> byPoints.reversed();
            case BOUNTY -> Comparator.comparing((RollResponse r) -> hits(r, bounty)).thenComparing(byPoints);
            case SHOWSTOPPER -> Comparator.comparingLong(Mode::rarest).thenComparing(byPoints);
            case WILDCARD -> throw new IllegalStateException("A Wildcard round is always played as another mode.");
        };
    }

    /**
     * Who the round is decided for: the player ids ranked top by {@link #order}. Usually that
     * is one player; an exact tie gives several, which the room settles with a sudden-death roll.
     *
     * @param rolls  each player's roll this round, by player id
     * @param bounty the bounty category (only Category Bounty uses it)
     */
    public List<String> winners(Map<String, RollResponse> rolls, CategoryView bounty) {
        Comparator<RollResponse> order = order(bounty);
        RollResponse best = rolls.values().stream().max(order).orElseThrow();
        return rolls.keySet().stream().filter(id -> order.compare(rolls.get(id), best) == 0).toList();
    }

    /**
     * The order the cards open in at the reveal: the roll the round is least about first, the
     * deciding one last. It ranks rolls exactly as {@link #winners} does, so the winners
     * always end up together at the end.
     */
    public List<String> revealOrder(Map<String, RollResponse> rolls, CategoryView bounty) {
        Comparator<RollResponse> order = order(bounty);
        return rolls.keySet().stream().sorted(Comparator.comparing(rolls::get, order)).toList();
    }

    /** Whether a roll matches the bounty category. */
    static boolean hits(RollResponse roll, CategoryView bounty) {
        return bounty != null && roll.matches().stream().anyMatch(c -> c.id().equals(bounty.id()));
    }

    /** A roll's rarest category, as its points in whole hundredths (0 for a roll with no matches). */
    static long rarest(RollResponse roll) {
        return roll.matches().isEmpty() ? 0 : Math.round(roll.matches().get(0).points() * Points.SCALE);
    }
}
