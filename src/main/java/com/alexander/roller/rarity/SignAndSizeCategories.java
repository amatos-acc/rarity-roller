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
        // Sizes were set for ±1,000,000.00. Since the range became ±5,000,000.00 (2026-12-28) the
        // ones that are a share of the range are 5 times bigger, so their odds stay the same;
        // the ones whose name gives a fixed size (five figures, last hundred ...) keep it.
        list.add(SIGN_AND_SIZE, "six-figures", "Six figures", "The whole part has exactly six figures: 100,000 to 999,999", "482,019.55",
                f -> f.whole() >= 100_000 && f.whole() <= 999_999).explain(Why.wholePart());
        list.add(SIGN_AND_SIZE, "high-roller", "High roller", "At least 2,500,000 away from zero", "3,412,040.18",
                f -> f.whole() >= 2_500_000).explain(Why.distance());
        list.add(SIGN_AND_SIZE, "upper-deck", "Upper deck", "At least 3,750,000 away from zero", "4,126,400.09",
                f -> f.whole() >= 3_750_000).explain(Why.distance());
        list.add(SIGN_AND_SIZE, "ground-floor", "Ground floor", "Less than 1,250,000 away from zero", "143,002.71",
                f -> f.whole() < 1_250_000).explain(Why.distance());
        list.add(SIGN_AND_SIZE, "five-figures", "Five figures or fewer", "Less than 100,000 away from zero", "84,310.27",
                f -> f.whole() < 100_000).explain(Why.distance());
        list.add(SIGN_AND_SIZE, "small-fry", "Small fry", "At most 10,000 away from zero (10,000.00 counts)", "7,402.18",
                f -> f.abs() <= 1_000_000).explain(Why.distance());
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
        list.add(SIGN_AND_SIZE, "near-halfway", "Near halfway", "Within 2,500 of 2,500,000 or -2,500,000", "-2,501,412.80",
                f -> f.abs() >= 249_750_000 && f.abs() <= 250_250_000).explain(Why.distanceFrom(250_000_000L));
        list.add(SIGN_AND_SIZE, "bullseye", "Bullseye", "Within 5 of 2,500,000 or -2,500,000", "2,499,997.42",
                f -> f.abs() >= 249_999_500 && f.abs() <= 250_000_500).explain(Why.distanceFrom(250_000_000L));
        list.add(SIGN_AND_SIZE, "danger-zone", "Danger zone", "At least 4,950,000 away from zero", "4,967,075.07",
                f -> f.whole() >= 4_950_000).explain(Why.distance());
        list.add(SIGN_AND_SIZE, "the-brink", "The brink", "At least 4,995,000 away from zero", "-4,997,013.61",
                f -> f.whole() >= 4_995_000).explain(Why.distance());
        list.add(SIGN_AND_SIZE, "last-hundred", "Last hundred", "At least 4,999,900 away from zero", "4,999,951.20",
                f -> f.whole() >= 4_999_900).explain(Why.distance());
        list.add(SIGN_AND_SIZE, "last-ten", "Last ten", "At least 4,999,990 away from zero", "-4,999,994.08",
                f -> f.whole() >= 4_999_990).explain(Why.distance());
        list.add(SIGN_AND_SIZE, "final-step", "Final step", "At least 4,999,999 away from zero", "4,999,999.47",
                f -> f.whole() >= 4_999_999).explain(Why.distance());
        addSimilarIdeas(list);
        addEvenStepFillers(list);
    }

    // ---------------------------------------------------------------- similar ideas (added 2026-12-19)

    private static void addSimilarIdeas(CategoryList list) {
        list.add(SIGN_AND_SIZE, "golden-cut", "Golden cut", "Within 125 of 3,090,169.94 or -3,090,169.94, where 5 million splits in the golden ratio",
                "3,090,201.37", f -> Math.abs(f.abs() - 309_016_994) <= 12_500).explain(Why.distanceFrom(309_016_994L));
    }

    // ---------------------------------------------------------------- even-step fillers (added 2026-12-19)

    private static void addEvenStepFillers(CategoryList list) {
        list.add(SIGN_AND_SIZE, "halfway-there", "Halfway there", "Within 50,000 of 2,500,000 or -2,500,000", "-2,531,140.27",
                f -> Math.abs(f.abs() - 250_000_000) <= 5_000_000).explain(Why.distanceFrom(250_000_000L));
    }
}
