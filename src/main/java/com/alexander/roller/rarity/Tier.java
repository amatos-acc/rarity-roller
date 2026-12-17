package com.alexander.roller.rarity;

/**
 * Rarity tiers, from most common to rarest. A category's tier comes from its exact
 * odds, written as "1 in X": it gets the first tier whose limit X does not exceed.
 */
public enum Tier {
    COMMON("Common", 10),
    UNCOMMON("Uncommon", 50),
    UNUSUAL("Unusual", 500),
    SCARCE("Scarce", 1_500),
    RARE("Rare", 7_500),
    EXCEPTIONAL("Exceptional", 50_000),
    EPIC("Epic", 250_000),
    FABLED("Fabled", 1_000_000),
    RELIC("Relic", 3_000_000),
    LEGENDARY("Legendary", 15_000_000),
    PRIMORDIAL("Primordial", 50_000_000),
    MYTHIC("Mythic", Double.POSITIVE_INFINITY);

    private final String label;
    private final double maxOneIn;

    Tier(String label, double maxOneIn) {
        this.label = label;
        this.maxOneIn = maxOneIn;
    }

    public String label() {
        return label;
    }

    /** The largest "1 in X" that still belongs to this tier. */
    public double maxOneIn() {
        return maxOneIn;
    }

    public static Tier forOneIn(double oneIn) {
        for (Tier t : values()) {
            if (oneIn <= t.maxOneIn) return t;
        }
        return MYTHIC;
    }
}
