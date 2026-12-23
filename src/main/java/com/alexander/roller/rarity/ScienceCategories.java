package com.alexander.roller.rarity;

import static com.alexander.roller.rarity.Theme.*;

import java.util.HashSet;
import java.util.Set;

/** Science and nature: light, the body, chemistry, physics, the Earth and the sky. */
final class ScienceCategories {

    private ScienceCategories() {}

    static void addTo(CategoryList list) {
        addLightAndBody(list);
        addChemistryAndPhysics(list);
        addEarth(list);
        addSky(list);
        addTierFillers(list);
        addObviousIdeas(list);
        addSimilarIdeas(list);
        addEvenStepFillers(list);
        addEvenStepFillersTwo(list);
        addEvenStepFillersThree(list);
    }

    private static Set<Long> setOf(long... values) {
        Set<Long> set = new HashSet<>();
        for (long v : values) set.add(v);
        return set;
    }

    /** The whole part is in a set; any decimals. */
    private static void addWholeIn(CategoryList list, String id, String name, String description, String example,
                                   long... wholes) {
        Set<Long> set = setOf(wholes);
        list.add(SCIENCE, id, name, description, example, f -> set.contains(f.whole()))
                .explain(Why.inSet(Why.Source.WHOLE_PART, set));
    }

    /** Exactly one of these values (given in hundredths), either sign. */
    private static void addExactly(CategoryList list, String id, String name, String description, String example,
                                   long... hundredths) {
        Set<Long> set = setOf(hundredths);
        list.add(SCIENCE, id, name, description, example, f -> set.contains(f.abs())).explain(Why.exactly());
    }

    private static void addLightAndBody(CategoryList list) {
        list.add(SCIENCE, "visible-light", "Visible light", "The whole part is 380 to 750, a wavelength in nm you can see",
                "540.10", f -> f.whole() >= 380 && f.whole() <= 750).explain(Why.wholePart());
        list.add(SCIENCE, "heart-rate", "Heart rate", "The whole part is 60 to 100, a normal resting heart rate", "72.32",
                f -> f.whole() >= 60 && f.whole() <= 100).explain(Why.wholePart());
        list.add(SCIENCE, "blood-pressure", "Blood pressure",
                "Reads like a healthy blood pressure: whole part 90 to 140, decimals 60 to 90, like 120.80 for 120/80",
                "120.80", f -> f.whole() >= 90 && f.whole() <= 140 && f.dec() >= 60 && f.dec() <= 90).explain(Why.wholeAndDecimals());
        addWholeIn(list, "human-body", "Human body",
                "206 (bones), 46 (chromosomes), 23 (chromosome pairs), 32 (teeth) or 37 (°C body temperature)",
                "206.11", 206, 46, 23, 32, 37);
        addWholeIn(list, "temperature-flip", "Temperature flip",
                "The whole part is 16, 61, 28 or 82: 16 °C is about 61 °F and 28 °C is about 82 °F", "61.50", 16, 61, 28, 82);
    }

    private static void addChemistryAndPhysics(CategoryList list) {
        list.add(SCIENCE, "element-number", "Element number", "The whole part is 1 to 118, an element on the periodic table",
                "85.56", f -> f.whole() >= 1 && f.whole() <= 118).explain(Why.wholePart());
        addWholeIn(list, "noble-gas", "Noble gas", "The whole part is a noble gas's atomic number: 2, 10, 18, 36, 54, 86 or 118",
                "86.88", 2, 10, 18, 36, 54, 86, 118);
        addWholeIn(list, "magic-number", "Magic number",
                "The whole part is a nuclear magic number, an extra-stable atom core: 2, 8, 20, 28, 50, 82 or 126",
                "126.89", 2, 8, 20, 28, 50, 82, 126);
        list.add(SCIENCE, "mach-number", "Mach number", "A whole multiple of 343, the speed of sound in m/s", "1,029.00",
                f -> f.isWhole() && f.whole() > 0 && f.whole() % 343 == 0).explain(Why.divides(Why.Source.WHOLE_NUMBER, 343));
        addWholeIn(list, "fine-structure", "Fine structure",
                "The whole part is 137: the fine-structure constant is about 1/137", "137.50", 137);
        addWholeIn(list, "hydrogen-line", "Hydrogen line", "The whole part is 1,420, the radio frequency hydrogen gives off in MHz",
                "1,420.40", 1_420);
        addExactly(list, "molar-mass", "Molar mass",
                "18.02 (water), 44.01 (CO₂), 32.00 (O₂), 28.01 (N₂), 58.44 (salt), 16.04 (methane), 46.07 (ethanol) or 180.16 (glucose)",
                "18.02", 1_802, 4_401, 3_200, 2_801, 5_844, 1_604, 4_607, 18_016);
        addExactly(list, "sea-level-pressure", "Sea-level pressure",
                "Air pressure at sea level: 1,013.25 hPa, 101.33 kPa, 14.70 psi, 760.00 mmHg, 29.92 inHg, 1.01 bar or 1.00 atm",
                "1,013.25", 101_325, 10_133, 1_470, 76_000, 2_992, 101, 100);
        list.addSigned(SCIENCE, "ph-scale", "pH scale", "From 0.00 to 14.00, the acid-to-base scale (positive only)", "7.00",
                f -> !f.negative() && f.abs() <= 1_400).explain(Why.signed());
        addExactly(list, "piano-key", "Piano key",
                "A note's frequency in Hz in the middle octave, C4 to B4: 261.63 (middle C), 277.18, 293.66, 311.13, 329.63, 349.23, 369.99, 392.00, 415.30, 440.00, 466.16 or 493.88",
                "261.63", 26_163, 27_718, 29_366, 31_113, 32_963, 34_923, 36_999, 39_200, 41_530, 44_000, 46_616, 49_388);
        list.add(SCIENCE, "doubling-time", "Doubling time", "Has 1248 or 8421 in it, digits doubling or halving", "12,480.49",
                f -> f.contains("1248") || f.contains("8421")).explain(Why.contains("1248", "8421"));
    }

    private static void addEarth(CategoryList list) {
        list.addSigned(SCIENCE, "death-zone", "Death zone", "8,000 to 8,848.99: above 8,000 m, up to Everest's summit (positive only)",
                "8,638.22", f -> !f.negative() && f.whole() >= 8_000 && f.whole() <= 8_848).explain(Why.signed());
        list.addSigned(SCIENCE, "below-sea-level", "Below sea level", "-1.00 to -430.99: land below sea level, down to the Dead Sea",
                "-86.40", f -> f.negative() && f.whole() >= 1 && f.whole() <= 430).explain(Why.signed());
        list.addSigned(SCIENCE, "twilight-zone", "Twilight zone", "-200.00 to -999.99: the dim ocean layer, in metres",
                "-512.77", f -> f.negative() && f.whole() >= 200 && f.whole() < 1_000).explain(Why.signed());
        list.addSigned(SCIENCE, "midnight-zone", "Midnight zone", "-1,000.00 to -3,999.99: ocean depths no sunlight reaches",
                "-2,417.30", f -> f.negative() && f.whole() >= 1_000 && f.whole() < 4_000).explain(Why.signed());
        list.addSigned(SCIENCE, "abyss", "Abyss", "-4,000.00 to -5,999.99: the abyssal ocean floor", "-4,820.15",
                f -> f.negative() && f.whole() >= 4_000 && f.whole() < 6_000).explain(Why.signed());
    }

    private static void addSky(CategoryList list) {
        addWholeIn(list, "planet-year", "Planet year",
                "A planet's year in Earth days: 88, 225, 365, 687, 4,333, 10,759, 30,687 or 60,190", "687.52",
                88, 225, 365, 687, 4_333, 10_759, 30_687, 60_190);
        addWholeIn(list, "constellations", "Constellations", "The whole part is 88, the number of official constellations",
                "88.55", 88);
        addExactly(list, "earth-facts", "Earth facts",
                "6,371.00 (radius, km), 23.44 (tilt, °), 11.19 (escape speed, km/s), 29.78 (orbit speed, km/s), 5.97 (mass, ×10²⁴ kg), 149.60 (million km to the Sun) or 510.07 (surface, million km²)",
                "23.44", 637_100, 2_344, 1_119, 2_978, 597, 14_960, 51_007);
        addExactly(list, "sky-clock", "Sky clock",
                "29.53 (days new moon to new moon), 27.32 (the Moon's orbit in days), 23.93 (hours in a star day) or 365.26 (days in a star year)",
                "29.53", 2_953, 2_732, 2_393, 36_526);
    }

    // ---------------------------------------------------------------- tier fillers (added 2026-12-19)

    private static void addTierFillers(CategoryList list) {
        addWholeIn(list, "metronome", "Metronome", "The whole part is a metronome marking: 40, 42 ... 60, 63, 66 ... 208 beats a minute",
                "120.35", 40, 42, 44, 46, 48, 50, 52, 54, 56, 58, 60, 63, 66, 69, 72, 76, 80, 84, 88, 92, 96,
                100, 104, 108, 112, 116, 120, 126, 132, 138, 144, 152, 160, 168, 176, 184, 192, 200, 208);
        Set<Long> stations = new HashSet<>();
        for (long fm = 8_810; fm <= 10_790; fm += 20) stations.add(fm);          // FM 88.1 to 107.9 MHz
        for (long am = 530; am <= 1_700; am += 10) stations.add(am * 100);       // AM 530 to 1,700 kHz
        list.addSigned(SCIENCE, "radio-dial", "Radio dial", "A radio station: FM 88.10 to 107.90 or AM 530 to 1,700 (positive only)",
                "101.10", f -> !f.negative() && stations.contains(f.abs())).explain(Why.signed());
        list.addSigned(SCIENCE, "kelvin", "Kelvin", "A whole °C from -100 to 200 written in kelvin: 173.15 to 473.15 (positive only)",
                "293.15", f -> !f.negative() && f.dec() == 15 && f.whole() >= 173 && f.whole() <= 473).explain(Why.signed());
        list.addSigned(SCIENCE, "cruising-altitude", "Cruising altitude", "9,000 to 12,000 (m), where airliners cruise (positive only)",
                "10,668.00", f -> !f.negative() && f.abs() >= 900_000 && f.abs() <= 1_200_000).explain(Why.signed());
        list.addSigned(SCIENCE, "low-earth-orbit", "Low Earth orbit", "160 to 2,000 (km), where satellites and the space station fly (positive only)",
                "408.00", f -> !f.negative() && f.abs() >= 16_000 && f.abs() <= 200_000).explain(Why.signed());
        list.addSigned(SCIENCE, "lava", "Lava", "700 to 1,200 (°C), as hot as molten rock (positive only)",
                "1,150.25", f -> !f.negative() && f.abs() >= 70_000 && f.abs() <= 120_000).explain(Why.signed());
        list.addSigned(SCIENCE, "sunlight-zone", "Sunlight zone", "-0.01 to -199.99 (m): the sunlit top of the ocean",
                "-50.00", f -> f.negative() && f.abs() < 20_000).explain(Why.signed());
        list.addSigned(SCIENCE, "earth-temperature", "Earth temperature",
                "-89.20 to 56.70 (°C), between the coldest and hottest temperatures ever recorded on Earth",
                "-89.20", f -> f.hundredths() >= -8_920 && f.hundredths() <= 5_670).explain(Why.signed());
        list.addSigned(SCIENCE, "guitar-range", "Guitar range",
                "82.41 to 1,318.51 (Hz), from a guitar's low E string to its top fret (positive only)",
                "440.00", f -> !f.negative() && f.abs() >= 8_241 && f.abs() <= 131_851).explain(Why.signed());
        list.addSigned(SCIENCE, "supertall", "Supertall", "300 to 828 (m), a supertall skyscraper, up to the Burj Khalifa (positive only)",
                "541.30", f -> !f.negative() && f.abs() >= 30_000 && f.abs() <= 82_800).explain(Why.signed());
        list.addSigned(SCIENCE, "human-height", "Human height", "140 to 210 (cm), a person's height (positive only)",
                "175.26", f -> !f.negative() && f.abs() >= 14_000 && f.abs() <= 21_000).explain(Why.signed());
        list.addSigned(SCIENCE, "daily-calories", "Daily calories", "1,600 to 3,000 (kcal), the food energy a person needs in a day (positive only)",
                "2,000.00", f -> !f.negative() && f.abs() >= 160_000 && f.abs() <= 300_000).explain(Why.signed());
        list.addSigned(SCIENCE, "spin-speed", "Spin speed",
                "0 to 1,670 (km/h), how fast the ground moves as Earth spins, from the poles to the equator (positive only)",
                "1,037.50", f -> !f.negative() && f.abs() <= 167_000).explain(Why.signed());
    }

    // ---------------------------------------------------------------- obvious ideas (added 2026-12-19)

    private static void addObviousIdeas(CategoryList list) {
        addExactly(list, "unit-conversion", "Unit conversion",
                "Exactly 2.54 (inch to cm), 1.61 (mile to km), 0.62 (km to mile), 0.45 (lb to kg), 3.28 (m to ft), 0.91 (yard to m), 28.35 (oz to g) or 3.79 (gallon to L)",
                "2.54", 254, 161, 62, 45, 328, 91, 2_835, 379);
    }

    // ---------------------------------------------------------------- similar ideas (added 2026-12-19)

    private static void addSimilarIdeas(CategoryList list) {
        list.addSigned(SCIENCE, "oven-temperature", "Oven temperature", "300 to 500 (°F), the usual oven settings (positive only)",
                "350.00", f -> !f.negative() && f.abs() >= 30_000 && f.abs() <= 50_000).explain(Why.signed());
        addWholeIn(list, "water-marks", "Water marks", "The whole part is where water freezes or boils: 0 or 100 (°C), 32 or 212 (°F)",
                "32.50", 0, 32, 100, 212);
    }

    // ---------------------------------------------------------------- even-step fillers (added 2026-12-19)

    private static void addEvenStepFillers(CategoryList list) {
        list.addSigned(SCIENCE, "everest-climb", "Everest climb", "0 to 29,032, the height of Everest in feet (positive only)",
                "29,032.00", f -> !f.negative() && f.abs() <= 2_903_200).explain(Why.signed());
        list.addSigned(SCIENCE, "ocean-floor", "Ocean floor", "0 to -35,876, the deepest ocean in feet (negative only)",
                "-35,876.00", f -> f.negative() && f.abs() <= 3_587_600).explain(Why.signed());
        list.addSigned(SCIENCE, "moon-orbit", "Moon orbit", "363,300 to 405,500, the closest and farthest the Moon gets in km (positive only)",
                "384,400.00", f -> !f.negative() && f.abs() >= 36_330_000 && f.abs() <= 40_550_000).explain(Why.signed());
    }

    // ---------------------------------------------------------------- even-step fillers, batch 2 (added 2026-12-19)

    private static void addEvenStepFillersTwo(CategoryList list) {
        list.addSigned(SCIENCE, "piano-range", "Piano range", "27.50 to 4,186.01, the lowest to highest piano notes in Hz (positive only)",
                "1,046.50", f -> !f.negative() && f.abs() >= 2_750 && f.abs() <= 418_601).explain(Why.signed());
        list.addSigned(SCIENCE, "hadal-zone", "Hadal zone", "-6,000.00 to -10,935.00: the deep ocean trenches, in metres",
                "-8,370.00", f -> f.negative() && f.abs() >= 600_000 && f.abs() <= 1_093_500).explain(Why.signed());
        list.addSigned(SCIENCE, "liquid-water", "Liquid water", "32 to 212 (°F), where water is liquid (positive only)",
                "98.60", f -> !f.negative() && f.abs() >= 3_200 && f.abs() <= 21_200).explain(Why.signed());
    }

    // ---------------------------------------------------------------- even-step fillers, batch 3 (added 2026-12-19)

    private static void addEvenStepFillersThree(CategoryList list) {
        list.addSigned(SCIENCE, "daily-steps", "Daily steps", "5,000 to 10,000: a day's steps (positive only)", "7,500.00",
                f -> !f.negative() && f.abs() >= 500_000 && f.abs() <= 1_000_000).explain(Why.signed());
        list.addSigned(SCIENCE, "fourteener", "Fourteener", "14,000 to 14,505: a mountain over 14,000 ft, up to Mount Whitney (positive only)",
                "14,179.00", f -> !f.negative() && f.abs() >= 1_400_000 && f.abs() <= 1_450_500).explain(Why.signed());
        list.addSigned(SCIENCE, "mains-voltage", "Mains voltage", "100 to 240: the voltage at a wall socket somewhere in the world (positive only)",
                "230.00", f -> !f.negative() && f.abs() >= 10_000 && f.abs() <= 24_000).explain(Why.signed());
        addExactly(list, "physics-constants", "Physics constants",
                "9.81 (g), 6.67 (G), 6.63 (Planck), 1.60 (electron charge), 8.31 (gas constant), 6.02 (Avogadro), 1.38 (Boltzmann) or 8.99 (Coulomb)",
                "6.63", 981, 667, 663, 160, 831, 602, 138, 899);
        addExactly(list, "imperial-units", "Imperial units",
                "12 (inches in a foot), 36 (in a yard), 16 (ounces in a pound), 14 (pounds in a stone), 1,760 (yards in a mile), 2,000 (pounds in a ton), 5,280 (feet in a mile) or 63,360 (inches in a mile)",
                "1,760.00", 1_200, 3_600, 1_600, 1_400, 176_000, 200_000, 528_000, 6_336_000);
        addExactly(list, "sound-speeds", "Sound speeds", "The speed of sound: 343.00 m/s, 1,234.80 km/h, 767.27 mph or 1,125.33 ft/s",
                "767.27", 34_300, 123_480, 76_727, 112_533);
        addExactly(list, "body-heat", "Body heat", "Body temperature: 37.00 °C, 98.60 °F or 310.15 K", "37.00", 3_700, 9_860, 31_015);
        addExactly(list, "moon-facts", "Moon facts", "1,737.40 (radius, km), 3,474.80 (width, km) or 1.62 (gravity, m/s²)", "1,737.40",
                173_740, 347_480, 162);
        addExactly(list, "sun-facts", "Sun facts", "696,340.00 (radius, km), 5,772.00 (surface, K), 8.32 (minutes for its light to reach us) or 4.60 (age, billion years)",
                "5,772.00", 69_634_000, 577_200, 832, 460);
    }
}
