package com.alexander.roller.rarity;

/**
 * The 25 tiers, from worst to best: 9 "bad" tiers for unusually low-scoring rolls, then
 * Common, then 15 rarity tiers. They follow "even steps": each tier is about 3.4 times
 * harder to reach than the one before it (and each category tier about 3 times rarer),
 * so no jump is much bigger than another. They are used in three ways:
 *
 * <ul>
 * <li><b>Categories</b> (never bad tiers) get a tier from their exact odds, written as
 *     "1 in X": the first tier whose category limit X is not exceeded.</li>
 * <li><b>Rolls</b> get a tier from their points: a roll reaches a tier when at most 1 roll
 *     in X (the roll target) scores as many points. Uncommon is the top half of all
 *     rolls, and each target after it is about 3.4 times the one before, up to Mythic
 *     at 1 in 50,000,000.</li>
 * <li><b>Bad rolls</b> get a bad tier when at most 1 roll in X (the bad tier's target)
 *     scores as few points or fewer, again about 3.4 times apart: Dull is the bottom 1 in
 *     11, Abyssal the bottom 1 in 57,000. Oblivion, the worst, holds only the lowest
 *     score possible.</li>
 * </ul>
 */
public enum Tier {
    // Bad tiers, worst first:      label          bottom 1 in X
    OBLIVION("Oblivion", Double.POSITIVE_INFINITY),   // only the lowest score possible
    ABYSSAL("Abyssal", 57_000),
    CURSED("Cursed", 17_000),
    DOOMED("Doomed", 5_000),
    DISMAL("Dismal", 1_500),
    BLEAK("Bleak", 440),
    DUD("Dud", 130),
    DRAB("Drab", 38),
    DULL("Dull", 11),

    //           label            category limit    roll target
    COMMON("Common", 10, 1),
    UNCOMMON("Uncommon", 30, 2),
    UNUSUAL("Unusual", 100, 7),
    SCARCE("Scarce", 300, 23),
    RARE("Rare", 1_000, 77),
    REMARKABLE("Remarkable", 2_500, 260),
    EXCEPTIONAL("Exceptional", 7_500, 880),
    EPIC("Epic", 25_000, 3_000),
    HEROIC("Heroic", 75_000, 10_000),
    FABLED("Fabled", 200_000, 34_000),
    ARCANE("Arcane", 600_000, 115_000),
    CELESTIAL("Celestial", 2_000_000, 390_000),
    RELIC("Relic", 5_000_000, 1_300_000),
    LEGENDARY("Legendary", 15_000_000, 4_400_000),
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
