package com.alexander.roller.rarity;

/**
 * Tiers, from worst to best. The first six are "bad" tiers for unusually low-scoring
 * rolls; the rest are rarity tiers, from most common to rarest. They are used in two ways:
 *
 * <ul>
 * <li><b>Categories</b> (never bad tiers) get a tier from their exact odds, written as "1 in X": the first
 *     tier whose category limit X is not exceeded.</li>
 * <li><b>Rolls</b> get a tier from their points, using the "Ramp" split: a roll reaches a
 *     tier when at most 1 roll in X (the roll target) scores as many points. The low
 *     tiers are wider than the category limits so a normal session has variety; from
 *     Relic up they are the same.</li>
 * <li><b>Bad rolls</b> get a bad tier when at most 1 roll in X (the bad tier's target)
 *     scores as few points or fewer: Dull is the bottom 10% of rolls, Abyssal about the
 *     bottom 1 in 50,000. Oblivion, the worst, holds only the lowest score possible.</li>
 * </ul>
 */
public enum Tier {
    // Bad tiers, worst first:   label        bottom 1 in X
    OBLIVION("Oblivion", Double.POSITIVE_INFINITY),   // only the lowest score possible
    ABYSSAL("Abyssal", 50_000),
    CURSED("Cursed", 10_000),
    DISMAL("Dismal", 1_000),
    DUD("Dud", 100),
    DULL("Dull", 10),

    //           label         category limit       roll target (the "Ramp" split)
    COMMON("Common", 10, 1),
    UNCOMMON("Uncommon", 50, 2),
    UNUSUAL("Unusual", 500, 5),
    SCARCE("Scarce", 1_500, 20),
    RARE("Rare", 7_500, 100),
    EXCEPTIONAL("Exceptional", 50_000, 600),
    EPIC("Epic", 250_000, 5_000),
    FABLED("Fabled", 1_000_000, 50_000),
    RELIC("Relic", 3_000_000, 1_000_000),
    LEGENDARY("Legendary", 15_000_000, 3_000_000),
    PRIMORDIAL("Primordial", 50_000_000, 15_000_000),
    MYTHIC("Mythic", Double.POSITIVE_INFINITY, 50_000_000);

    private final String label;
    private final double maxOneIn;
    private final double rollOneIn;
    private final boolean bad;

    Tier(String label, double maxOneIn, double rollOneIn) {
        this.label = label;
        this.maxOneIn = maxOneIn;
        this.rollOneIn = rollOneIn;
        this.bad = false;
    }

    /** A bad tier: rolls only, for the bottom 1 in {@code bottomOneIn} of all rolls. */
    Tier(String label, double bottomOneIn) {
        this.label = label;
        this.maxOneIn = 0;   // no category is ever this tier
        this.rollOneIn = bottomOneIn;
        this.bad = true;
    }

    /** Whether this is a bad tier (Dull to Oblivion), which only low-scoring rolls get. */
    public boolean isBad() {
        return bad;
    }

    public String label() {
        return label;
    }

    /** The largest "1 in X" that still belongs to this tier. */
    public double maxOneIn() {
        return maxOneIn;
    }

    /**
     * For rolls: a roll reaches this tier if at most 1 roll in this many scores at least
     * as many points (2 means the top half of all rolls). For a bad tier it is the other
     * way round: at most 1 roll in this many scores as few points or fewer.
     */
    public double rollOneIn() {
        return rollOneIn;
    }

    /** The tier of a category whose odds are 1 in {@code oneIn}. */
    public static Tier forOneIn(double oneIn) {
        for (Tier t : values()) {
            if (!t.bad && oneIn <= t.maxOneIn) return t;
        }
        return MYTHIC;
    }
}
