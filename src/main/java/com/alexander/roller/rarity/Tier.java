package com.alexander.roller.rarity;

/**
 * The 50 tiers, from worst to best: 20 "bad" tiers for unusually low-scoring rolls, then
 * Common, then 29 rarity tiers. For rolls they follow "growing steps": the first tiers past
 * Common are only about 1.5 times apart, and each step is a little bigger than the one
 * before, up to about 2.6 times apart just under Mythic, so the lower and middle tiers come
 * often and the climb gets steeper near the top. They are used in three ways:
 *
 * <ul>
 * <li><b>Categories</b> (never bad tiers) get a tier from their exact odds, written as
 *     "1 in X": the first tier whose category limit X is not exceeded. Only 20 tiers are
 *     category tiers, with limits set so each holds 35 to 70 categories; the others are for
 *     rolls only and have no category limit.</li>
 * <li><b>Rolls</b> get a tier from their points: a roll reaches a tier when at most 1 roll
 *     in X (the roll target) scores as many points. Uncommon is the top half of all
 *     rolls and Mythic, at 1 in 50,000,000, holds the very top; the 24 tiers between them
 *     grow from 1.5 times apart (Noted, 1 in 3) to about 2.6 times apart (Immortal, 1 in
 *     19,200,000), each rounded to three figures. Above Mythic are Transcendent (1 in
 *     100,000,000), Infinite (1 in 200,000,000) and Zenith (1 in 400,000,000), the top ten,
 *     top five and top two rolls.</li>
 * <li><b>Bad rolls</b> get a bad tier when at most 1 roll in X (the bad tier's target)
 *     scores as few points or fewer, in the same growing steps (1.5 to about 2.7 times
 *     apart): Meh is the bottom 1 in 5.5, Dull 1 in 8.2, ..., Blighted the bottom 1 in 1,441,792. Oblivion, the worst, holds only the lowest score
 *     possible. (The lowest scores come in big ties: after Oblivion's 28 rolls the next
 *     score is shared by 202, so no bad tier can be much smaller than Blighted.) Awkward,
 *     once between Bleak and Dismal, was removed, and the tiers below it each moved up a step.</li>
 * </ul>
 */
public enum Tier {
    // The last number on each line is the tier's "effect odds": the roll target it had before the
    // growing steps (when every tier was twice the one before). Effect lengths are worked out from
    // it, so changing how often a tier comes does not change how long its effect plays.
    // Bad tiers, worst first:      label          bottom 1 in X   effect odds
    OBLIVION("Oblivion", Double.POSITIVE_INFINITY, Double.POSITIVE_INFINITY),   // only the lowest score possible
    BLIGHTED("Blighted", 1_441_792, 1_441_792),
    DAMNED("Damned", 541_000, 720_896),
    PLAGUED("Plagued", 210_000, 360_448),
    WRETCHED("Wretched", 84_200, 180_224),
    SHATTERED("Shattered", 34_900, 90_112),
    FORSAKEN("Forsaken", 15_000, 45_056),
    ABYSSAL("Abyssal", 6_660, 22_528),
    CURSED("Cursed", 3_060, 11_264),
    HAUNTED("Haunted", 1_450, 5_632),
    DOOMED("Doomed", 715, 2_816),
    GRIM("Grim", 364, 1_408),
    DISMAL("Dismal", 191, 704),
    BLEAK("Bleak", 104, 352),
    DUD("Dud", 58.6, 176),
    FLAT("Flat", 34.1, 88),
    WILTED("Wilted", 20.5, 44),
    BLAND("Bland", 12.8, 22),
    DULL("Dull", 8.2, 11),
    MEH("Meh", 5.5, 5.5),

    //           label            category limit    roll target    effect odds
    // (a category limit of 0 means a roll-only tier: no category ever gets it)
    // The 20 category limits were chosen (two figures each) so every category tier holds
    // between 35 and 70 of the categories (35 to 63 since the range shrank to ±2,000,000.00): a category's tier
    // says how its rarity ranks among all the categories, in even steps of about a twentieth.
    COMMON("Common", 7.3, 1, 1),
    UNCOMMON("Uncommon", 21, 2, 2),
    NOTED("Noted", 54, 3, 4),
    UNUSUAL("Unusual", 130, 4.6, 8),
    CURIOUS("Curious", 0, 7.2, 16),
    SCARCE("Scarce", 420, 11.6, 32),
    RARE("Rare", 1_100, 19.1, 64),
    PRIZED("Prized", 0, 32.2, 128),
    REMARKABLE("Remarkable", 2_400, 55.4, 256),
    DAZZLING("Dazzling", 0, 97.6, 512),
    EXCEPTIONAL("Exceptional", 5_500, 176, 1_024),
    MAJESTIC("Majestic", 13_000, 325, 2_048),
    EPIC("Epic", 33_000, 613, 4_096),
    HEROIC("Heroic", 100_000, 1_180, 8_192),
    STORIED("Storied", 0, 2_340, 16_384),
    FABLED("Fabled", 210_000, 4_730, 32_768),
    ENCHANTED("Enchanted", 0, 9_790, 65_536),
    ARCANE("Arcane", 390_000, 20_700, 131_072),
    ETHEREAL("Ethereal", 1_100_000, 44_900, 262_144),
    CELESTIAL("Celestial", 2_400_000, 99_600, 524_288),
    RELIC("Relic", 6_800_000, 226_000, 1_048_576),
    EXALTED("Exalted", 0, 525_000, 2_097_152),
    LEGENDARY("Legendary", 17_000_000, 1_250_000, 4_194_304),
    TITANIC("Titanic", 33_000_000, 2_700_000, 8_388_608),
    PRIMORDIAL("Primordial", 190_000_000, 5_000_000, 16_777_216),
    IMMORTAL("Immortal", 0, 10_000_000, 33_554_432),
    MYTHIC("Mythic", Double.POSITIVE_INFINITY, 20_000_000, 50_000_000),
    TRANSCENDENT("Transcendent", 0, 40_000_000, 100_000_000),    // roll-only: the top ten rolls
    INFINITE("Infinite", 0, 80_000_000, 200_000_000),            // roll-only: the top five rolls
    ZENITH("Zenith", 0, 160_000_000, 400_000_000);               // roll-only: the top two rolls
    // On the ±2,000,000.00 range (2026-12-31) Mythic to Zenith keep their numbers of rolls (top 20,
    // 10, 5 and 2), so their roll targets are 0.4 times what they were. Immortal and Primordial were
    // then smoothed to the top 40 and 80 rolls, so each holds about half as many rolls as the tier
    // below it, and Titanic to the top 148, so the growing steps up to it still grow. Effect odds
    // (the last number) are unchanged.

    private final String label;
    private final double maxOneIn;
    private final double rollOneIn;
    private final double effectOneIn;
    private final boolean bad;

    Tier(String label, double maxOneIn, double rollOneIn, double effectOneIn) {
        this.label = label;
        this.maxOneIn = maxOneIn;
        this.rollOneIn = rollOneIn;
        this.effectOneIn = effectOneIn;
        this.bad = false;
    }

    /** A bad tier: rolls only, for the bottom 1 in {@code bottomOneIn} of all rolls. */
    Tier(String label, double bottomOneIn, double effectOneIn) {
        this.label = label;
        this.maxOneIn = 0;   // no category is ever this tier
        this.rollOneIn = bottomOneIn;
        this.effectOneIn = effectOneIn;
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
     * The odds that set Oblivion's effect length: 28 of the 1,000,000,001 rolls shared the
     * lowest score on the ±5,000,000.00 range (1 in 36 million, 56.8 s), and the effect is timed
     * to that length, so it stays fixed. (On ±2,000,000.00 it is 12 of 400,000,001; on the old
     * ±1,000,000.00 range it was 114 of 200,000,001, 34.4 s.)
     */
    static final double OBLIVION_ONE_IN = 1_000_000_001.0 / 28;

    /** Every effect plays this many times slower than its script (FX_SLOW in effects.js). */
    static final int EFFECT_SLOWDOWN = 2;

    /**
     * How long this tier's effect plays on the page, in milliseconds, from its effect odds (the
     * old evenly doubling targets, not today's roll targets). Its script runs from 2 s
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
        // From the effect odds (the old, evenly doubling targets), not the roll target, so the
        // growing steps left every effect's length (and the page's timings) as it was.
        double oneIn = this == OBLIVION ? OBLIVION_ONE_IN
                     : bad && effectOneIn > BLEAK.effectOneIn ? effectOneIn * 2   // as before Awkward went
                     : effectOneIn;
        double t = (log2(oneIn) - 2) / (log2(MYTHIC.effectOneIn) - 2);   // Noted 0 ... Mythic 1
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
