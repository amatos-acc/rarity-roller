package com.alexander.roller.rarity;

/**
 * Rarity tiers, from most common to rarest. They are used in two ways:
 *
 * <ul>
 * <li><b>Categories</b> get a tier from their exact odds, written as "1 in X": the first
 *     tier whose category limit X is not exceeded.</li>
 * <li><b>Rolls</b> get a tier from their points, using the "Ramp" split: a roll reaches a
 *     tier when at most 1 roll in X (the roll target) scores as many points. The low
 *     tiers are wider than the category limits so a normal session has variety; from
 *     Relic up they are the same.</li>
 * </ul>
 */
public enum Tier {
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

    Tier(String label, double maxOneIn, double rollOneIn) {
        this.label = label;
        this.maxOneIn = maxOneIn;
        this.rollOneIn = rollOneIn;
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
     * as many points (2 means the top half of all rolls).
     */
    public double rollOneIn() {
        return rollOneIn;
    }

    /** The tier of a category whose odds are 1 in {@code oneIn}. */
    public static Tier forOneIn(double oneIn) {
        for (Tier t : values()) {
            if (oneIn <= t.maxOneIn) return t;
        }
        return MYTHIC;
    }
}
