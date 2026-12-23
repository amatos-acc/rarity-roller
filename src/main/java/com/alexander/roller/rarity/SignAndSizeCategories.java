package com.alexander.roller.rarity;

import static com.alexander.roller.rarity.Theme.*;

/** Sign and size: positive or negative, and how far from zero. */
final class SignAndSizeCategories {

    private SignAndSizeCategories() {}

    static void addTo(CategoryList list) {
        list.addSigned(SIGN_AND_SIZE, "below-zero", "Below zero", "Any negative roll", "-5,210.33",
                f -> f.negative()).explain(Why.signed());
        list.addSigned(SIGN_AND_SIZE, "sunny-side", "Sunny side", "Any positive roll", "5,210.33",
                f -> !f.negative() && f.abs() > 0).explain(Why.signed());
        list.add(SIGN_AND_SIZE, "six-figures", "Six figures", "Whole part of 100,000 or more", "482,019.55",
                f -> f.whole() >= 100_000).explain(Why.wholePart());
        list.add(SIGN_AND_SIZE, "high-roller", "High roller", "At least 500,000 away from zero", "731,204.18",
                f -> f.whole() >= 500_000).explain(Why.distance());
        list.add(SIGN_AND_SIZE, "upper-deck", "Upper deck", "At least 750,000 away from zero", "812,640.09",
                f -> f.whole() >= 750_000).explain(Why.distance());
        list.add(SIGN_AND_SIZE, "ground-floor", "Ground floor", "Less than 250,000 away from zero", "143,002.71",
                f -> f.whole() < 250_000).explain(Why.distance());
        list.add(SIGN_AND_SIZE, "five-figures", "Five figures or fewer", "Less than 100,000 away from zero", "84,310.27",
                f -> f.whole() < 100_000).explain(Why.distance());
        list.add(SIGN_AND_SIZE, "small-fry", "Small fry", "Less than 10,000 away from zero", "7,402.18",
                f -> f.whole() < 10_000).explain(Why.distance());
        list.add(SIGN_AND_SIZE, "hundreds-club", "Hundreds club", "Less than 1,000 away from zero", "-512.64",
                f -> f.whole() < 1_000).explain(Why.distance());
        list.add(SIGN_AND_SIZE, "double-digits", "Double digits", "Less than 100 away from zero", "56.03",
                f -> f.whole() < 100).explain(Why.distance());
        list.add(SIGN_AND_SIZE, "tiny", "Tiny", "Between -10 and 10", "-4.27",
                f -> f.whole() < 10).explain(Why.signed());
        list.addSigned(SIGN_AND_SIZE, "just-below-zero", "Just below zero", "Between -1 and 0", "-0.37",
                f -> f.negative() && f.whole() == 0).explain(Why.signed());
        list.addSigned(SIGN_AND_SIZE, "just-above-zero", "Just above zero", "Between 0 and 1", "0.37",
                f -> !f.negative() && f.whole() == 0 && f.abs() > 0).explain(Why.signed());
        list.add(SIGN_AND_SIZE, "near-halfway", "Near halfway", "Within 500 of 500,000 or -500,000", "-500,412.80",
                f -> f.abs() >= 49_950_000 && f.abs() <= 50_050_000).explain(Why.distanceFrom(50_000_000L));
        list.add(SIGN_AND_SIZE, "bullseye", "Bullseye", "Within 1 of 500,000 or -500,000", "499,999.42",
                f -> f.abs() >= 49_999_900 && f.abs() <= 50_000_100).explain(Why.distanceFrom(50_000_000L));
        list.add(SIGN_AND_SIZE, "danger-zone", "Danger zone", "At least 990,000 away from zero", "993,415.07",
                f -> f.whole() >= 990_000).explain(Why.distance());
        list.add(SIGN_AND_SIZE, "the-brink", "The brink", "At least 999,000 away from zero", "-999,402.61",
                f -> f.whole() >= 999_000).explain(Why.distance());
        list.add(SIGN_AND_SIZE, "last-hundred", "Last hundred", "At least 999,900 away from zero", "999,951.20",
                f -> f.whole() >= 999_900).explain(Why.distance());
        list.add(SIGN_AND_SIZE, "last-ten", "Last ten", "At least 999,990 away from zero", "-999,994.08",
                f -> f.whole() >= 999_990).explain(Why.distance());
        list.add(SIGN_AND_SIZE, "final-step", "Final step", "At least 999,999 away from zero", "999,999.47",
                f -> f.whole() >= 999_999).explain(Why.distance());
        addSimilarIdeas(list);
        addEvenStepFillers(list);
    }

    // ---------------------------------------------------------------- similar ideas (added 2026-12-19)

    private static void addSimilarIdeas(CategoryList list) {
        list.add(SIGN_AND_SIZE, "golden-cut", "Golden cut", "Within 25 of 618,033.99 or -618,033.99, where a million splits in the golden ratio",
                "618,040.51", f -> Math.abs(f.abs() - 61_803_399) <= 2_500).explain(Why.distanceFrom(61_803_399L));
    }

    // ---------------------------------------------------------------- even-step fillers (added 2026-12-19)

    private static void addEvenStepFillers(CategoryList list) {
        list.add(SIGN_AND_SIZE, "halfway-there", "Halfway there", "Within 10,000 of 500,000 or -500,000", "-503,114.27",
                f -> Math.abs(f.abs() - 50_000_000) <= 1_000_000).explain(Why.distanceFrom(50_000_000L));
    }
}
