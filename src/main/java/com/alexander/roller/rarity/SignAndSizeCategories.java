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
        // Sizes were set for ±1,000,000.00, then made 5 times bigger for ±5,000,000.00 (2026-12-28).
        // Since the range became ±2,000,000.00 (2026-12-31) the ones that are a share of the range
        // are 0.4 times that, so their odds stay the same; the ones whose name gives a fixed size
        // (five figures, last hundred ...) keep it, counted back from 2,000,000.
        list.add(SIGN_AND_SIZE, "six-figures", "Six figures", "The whole part has exactly six figures: 100,000 to 999,999", "482,019.55",
                f -> f.whole() >= 100_000 && f.whole() <= 999_999).explain(Why.wholePart());
        list.add(SIGN_AND_SIZE, "high-roller", "High roller", "At least 1,000,000 away from zero", "1,412,040.18",
                f -> f.whole() >= 1_000_000).explain(Why.distance());
        list.add(SIGN_AND_SIZE, "upper-deck", "Upper deck", "At least 1,500,000 away from zero", "1,626,400.09",
                f -> f.whole() >= 1_500_000).explain(Why.distance());
        list.add(SIGN_AND_SIZE, "ground-floor", "Ground floor", "Less than 500,000 away from zero", "143,002.71",
                f -> f.whole() < 500_000).explain(Why.distance());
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
        list.add(SIGN_AND_SIZE, "near-halfway", "Near halfway", "Within 1,000 of 1,000,000 or -1,000,000", "-1,000,612.80",
                f -> f.abs() >= 99_900_000 && f.abs() <= 100_100_000).explain(Why.distanceFrom(100_000_000L));
        list.add(SIGN_AND_SIZE, "bullseye", "Bullseye", "Within 2 of 1,000,000 or -1,000,000", "999,998.42",
                f -> f.abs() >= 99_999_800 && f.abs() <= 100_000_200).explain(Why.distanceFrom(100_000_000L));
        list.add(SIGN_AND_SIZE, "danger-zone", "Danger zone", "At least 1,980,000 away from zero", "1,987,075.07",
                f -> f.whole() >= 1_980_000).explain(Why.distance());
        list.add(SIGN_AND_SIZE, "the-brink", "The brink", "At least 1,998,000 away from zero", "-1,998,513.61",
                f -> f.whole() >= 1_998_000).explain(Why.distance());
        list.add(SIGN_AND_SIZE, "last-hundred", "Last hundred", "At least 1,999,900 away from zero", "1,999,951.20",
                f -> f.whole() >= 1_999_900).explain(Why.distance());
        list.add(SIGN_AND_SIZE, "last-ten", "Last ten", "At least 1,999,990 away from zero", "-1,999,994.08",
                f -> f.whole() >= 1_999_990).explain(Why.distance());
        list.add(SIGN_AND_SIZE, "final-step", "Final step", "At least 1,999,999 away from zero", "1,999,999.47",
                f -> f.whole() >= 1_999_999).explain(Why.distance());
        addSimilarIdeas(list);
        addEvenStepFillers(list);
        addRangeLandmarks(list);
    }

    // ---------------------------------------------------------------- range landmarks (added 2026-12-31)

    /** Points that split the ±2,000,000.00 range evenly: quarters, thirds, tenths and hundredths of the way out. */
    private static void addRangeLandmarks(CategoryList list) {
        list.add(SIGN_AND_SIZE, "quarter-way", "Quarter way",
                "Within 5,000 of 500,000 or 1,500,000 (either sign), a quarter or three quarters of the way out", "-1,503,210.44",
                f -> fromQuarter(f) <= 500_000).explain((f, out) -> Why.distanceFrom(nearestQuarter(f)).explain(f, out));
        list.add(SIGN_AND_SIZE, "quarter-way-bullseye", "Quarter-way bullseye", "Within 2 of 500,000 or 1,500,000 (either sign)", "499,998.73",
                f -> fromQuarter(f) <= 200).explain((f, out) -> Why.distanceFrom(nearestQuarter(f)).explain(f, out));
        list.add(SIGN_AND_SIZE, "milestone", "Milestone",
                "The whole part is a multiple of 200,000 (each tenth of the way out), like 1,400,000.37", "1,400,000.37",
                f -> f.whole() > 0 && f.whole() % 200_000 == 0).explain(Why.wholePart());
        list.add(SIGN_AND_SIZE, "percent-step", "Percent step",
                "The whole part is a multiple of 20,000 (each 1% of the way out), like 1,340,000.52", "1,340,000.52",
                f -> f.whole() > 0 && f.whole() % 20_000 == 0).explain(Why.wholePart());
        list.add(SIGN_AND_SIZE, "thirds-of-the-way", "Thirds of the way",
                "The whole part is 666,666 or 1,333,333, a third or two thirds of the way out", "-666,666.67",
                f -> f.whole() == 666_666 || f.whole() == 1_333_333).explain(Why.wholePart());
        list.add(SIGN_AND_SIZE, "million-and-change", "Million and change", "The whole part is exactly 1,000,000 (any cents)",
                "1,000,000.42", f -> f.whole() == 1_000_000).explain(Why.wholePart());
    }

    /** The nearest quarter point, 500,000.00 or 1,500,000.00, in hundredths. */
    private static long nearestQuarter(RollFacts f) {
        return f.abs() < 100_000_000 ? 50_000_000 : 150_000_000;
    }

    /** How far the number is from the nearest quarter point, in hundredths. */
    private static long fromQuarter(RollFacts f) {
        return Math.abs(f.abs() - nearestQuarter(f));
    }

    // ---------------------------------------------------------------- similar ideas (added 2026-12-19)

    private static void addSimilarIdeas(CategoryList list) {
        list.add(SIGN_AND_SIZE, "golden-cut", "Golden cut", "Within 50 of 1,236,067.98 or -1,236,067.98, where 2 million splits in the golden ratio",
                "1,236,091.37", f -> Math.abs(f.abs() - 123_606_798) <= 5_000).explain(Why.distanceFrom(123_606_798L));
    }

    // ---------------------------------------------------------------- even-step fillers (added 2026-12-19)

    private static void addEvenStepFillers(CategoryList list) {
        list.add(SIGN_AND_SIZE, "halfway-there", "Halfway there", "Within 20,000 of 1,000,000 or -1,000,000", "-1,012,140.27",
                f -> Math.abs(f.abs() - 100_000_000) <= 2_000_000).explain(Why.distanceFrom(100_000_000L));
    }
}
