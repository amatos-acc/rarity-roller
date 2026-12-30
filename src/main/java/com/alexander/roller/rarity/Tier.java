package com.alexander.roller.rarity;

/**
 * The 50 tiers, from worst to best: 20 "bad" tiers for unusually low-scoring rolls, then
 * Common, then 29 rarity tiers. They follow "even steps" of 2: each tier is about twice as
 * hard to reach as the one before it, so no jump is much bigger than another. They are
 * used in three ways:
 *
 * <ul>
 * <li><b>Categories</b> (never bad tiers) get a tier from their exact odds, written as
 *     "1 in X": the first tier whose category limit X is not exceeded. Only 20 tiers are
 *     category tiers, with limits set so each holds 35 to 70 categories; the others are for
 *     rolls only and have no category limit.</li>
 * <li><b>Rolls</b> get a tier from their points: a roll reaches a tier when at most 1 roll
 *     in X (the roll target) scores as many points. Uncommon is the top half of all
 *     rolls, and each target after it is twice the one before, up to Primordial at 1 in
 *     16,777,216 (2<sup>24</sup>) and Immortal at 1 in 33,554,432. Mythic, at 1 in 50,000,000,
 *     holds the very top; above it are Transcendent (1 in 100,000,000), Infinite (1 in
 *     200,000,000) and Zenith (1 in 400,000,000), the top ten, top five and top two rolls.</li>
 * <li><b>Bad rolls</b> get a bad tier when at most 1 roll in X (the bad tier's target)
 *     scores as few points or fewer, again twice apart: Meh is the bottom 1 in 5.5,
 *     Blighted the bottom 1 in 1,441,792. Oblivion, the worst, holds only the lowest score
 *     possible. (The lowest scores come in big ties: after Oblivion's 28 rolls the next
 *     score is shared by 202, so no bad tier can be much smaller than Blighted.) Awkward,
 *     once between Bleak and Dismal, was removed, and the tiers below it each moved up a step.</li>
 * </ul>
 */
public enum Tier {
    // Bad tiers, worst first:      label          bottom 1 in X
    OBLIVION("Oblivion", Double.POSITIVE_INFINITY),   // only the lowest score possible
    BLIGHTED("Blighted", 1_441_792),
    DAMNED("Damned", 720_896),
    PLAGUED("Plagued", 360_448),
    WRETCHED("Wretched", 180_224),
    SHATTERED("Shattered", 90_112),
    FORSAKEN("Forsaken", 45_056),
    ABYSSAL("Abyssal", 22_528),
    CURSED("Cursed", 11_264),
    HAUNTED("Haunted", 5_632),
    DOOMED("Doomed", 2_816),
    GRIM("Grim", 1_408),
    DISMAL("Dismal", 704),
    BLEAK("Bleak", 352),
    DUD("Dud", 176),
    FLAT("Flat", 88),
    WILTED("Wilted", 44),
    BLAND("Bland", 22),
    DULL("Dull", 11),
    MEH("Meh", 5.5),

    //           label            category limit    roll target
    // (a category limit of 0 means a roll-only tier: no category ever gets it)
    // The 20 category limits were chosen (two figures each) so every category tier holds
    // between 35 and 70 of the categories (37 to 46 today, about 40 each): a category's tier
    // says how its rarity ranks among all the categories, in even steps of about a twentieth.
    COMMON("Common", 7.3, 1),
    UNCOMMON("Uncommon", 21, 2),
    NOTED("Noted", 54, 4),
    UNUSUAL("Unusual", 130, 8),
    CURIOUS("Curious", 0, 16),
    SCARCE("Scarce", 420, 32),
    RARE("Rare", 1_100, 64),
    PRIZED("Prized", 0, 128),
    REMARKABLE("Remarkable", 2_400, 256),
    DAZZLING("Dazzling", 0, 512),
    EXCEPTIONAL("Exceptional", 5_500, 1_024),
    MAJESTIC("Majestic", 14_000, 2_048),
    EPIC("Epic", 30_000, 4_096),
    HEROIC("Heroic", 100_000, 8_192),
    STORIED("Storied", 0, 16_384),
    FABLED("Fabled", 210_000, 32_768),
    ENCHANTED("Enchanted", 0, 65_536),
    ARCANE("Arcane", 440_000, 131_072),
    ETHEREAL("Ethereal", 1_100_000, 262_144),
    CELESTIAL("Celestial", 5_000_000, 524_288),
    RELIC("Relic", 11_000_000, 1_048_576),
    EXALTED("Exalted", 0, 2_097_152),
    LEGENDARY("Legendary", 28_000_000, 4_194_304),
    TITANIC("Titanic", 72_000_000, 8_388_608),
    PRIMORDIAL("Primordial", 260_000_000, 16_777_216),
    IMMORTAL("Immortal", 0, 33_554_432),
    MYTHIC("Mythic", Double.POSITIVE_INFINITY, 50_000_000),
    TRANSCENDENT("Transcendent", 0, 100_000_000),   // roll-only: the top ten rolls
    INFINITE("Infinite", 0, 200_000_000),           // roll-only: the top five rolls
    ZENITH("Zenith", 0, 400_000_000);               // roll-only: the top two rolls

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

    /** Whether this is a bad tier (Meh to Oblivion), which only low-scoring rolls get. */
    public boolean isBad() {
        return bad;
    }

    public String label() {
        return label;
    }

    /** Whether categories can get this tier (20 tiers can; the rest are for rolls only). */
    public boolean isCategoryTier() {
        return !bad && maxOneIn > 0;
    }

    /** The largest "1 in X" that still belongs to this tier (0 for a roll-only tier). */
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

    /**
     * The odds that set Oblivion's effect length: 28 of the 1,000,000,001 rolls share the
     * lowest score (1 in 36 million, 56.8 s). On the old ±1,000,000.00 range it was 114 of
     * 200,000,001 (34.4 s).
     */
    static final double OBLIVION_ONE_IN = (double) com.alexander.roller.roll.Roll.OUTCOMES / 28;

    /** Every effect plays this many times slower than its script (FX_SLOW in effects.js). */
    static final int EFFECT_SLOWDOWN = 2;

    /**
     * How long this tier's effect plays on the page, in milliseconds. Its script runs from 2 s
     * for Noted (1 in 4), rising evenly with each doubling of rarity, to 30 s for Mythic (1 in
     * 50 million), rounded to a tenth of a second; the page plays every script EFFECT_SLOWDOWN
     * times slower, so 4 s to 60 s. Immortal, Transcendent, Infinite and Zenith sit on the same
     * curve. The twelve top tiers (Ethereal to Zenith) then play 15% longer, for their closing
     * acts: Mythic 69 s, Zenith 97.2 s. Bad tiers use the same scale, and Oblivion uses its
     * real odds (56.8 s). The bad tiers below Bleak keep the lengths they had before Awkward was
     * removed (one step rarer), because their effects are timed to them. Common, Uncommon, Meh
     * and Dull have no effect (0). The page's FX_MS table in effects.js holds the script lengths.
     */
    public long effectMillis() {
        if (this == COMMON || this == UNCOMMON || this == MEH || this == DULL) return 0;
        double oneIn = this == OBLIVION ? OBLIVION_ONE_IN
                     : bad && rollOneIn > BLEAK.rollOneIn ? rollOneIn * 2   // as before Awkward went
                     : rollOneIn;
        double t = (log2(oneIn) - 2) / (log2(MYTHIC.rollOneIn) - 2);   // Noted 0 ... Mythic 1
        long script = Math.round(2000 * Math.pow(15, t) / 100) * 100;
        // The storybook redraw gave the top twelve tiers a new closing act each: 15% longer.
        if (STRETCHED.contains(this)) script = Math.round(script * STORYBOOK_STRETCH / 100) * 100;
        return script * EFFECT_SLOWDOWN;
    }

    /** How much longer the redrawn top tiers' effects play (each gained a closing act). */
    static final double STORYBOOK_STRETCH = 1.15;

    /** The tiers whose effects were redrawn with a new closing act, Ethereal up to Zenith. */
    static final java.util.Set<Tier> STRETCHED = java.util.EnumSet.of(ETHEREAL, CELESTIAL, RELIC, EXALTED, LEGENDARY,
        TITANIC, PRIMORDIAL, IMMORTAL, MYTHIC, TRANSCENDENT, INFINITE, ZENITH);

    private static double log2(double x) {
        return Math.log(x) / Math.log(2);
    }

    /** The tier of a category whose odds are 1 in {@code oneIn}. */
    public static Tier forOneIn(double oneIn) {
        for (Tier t : values()) {
            if (t.isCategoryTier() && oneIn <= t.maxOneIn) return t;
        }
        return MYTHIC;
    }
}
