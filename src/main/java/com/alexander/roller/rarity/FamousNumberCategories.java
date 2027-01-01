package com.alexander.roller.rarity;

import static com.alexander.roller.rarity.Theme.*;

import java.util.Set;

/** Famous numbers: exact values like 3.14 or -273.15. */
final class FamousNumberCategories {

    private FamousNumberCategories() {}

    static void addTo(CategoryList list) {
        list.add(FAMOUS, "absolute-zero", "Absolute zero", "Exactly 0.00", "0.00", f -> f.abs() == 0).explain(Why.exactly());
        list.famous("the-edge", "The edge", "Exactly 2,000,000.00 or -2,000,000.00, the ends of the range", "2,000,000.00");
        list.famous("one-short", "One short", "999,999.99 or -999,999.99", "999,999.99");
        list.famous("penny", "Penny", "0.01 or -0.01", "0.01");
        list.famous("halfway", "Halfway", "Exactly 500,000.00 or -500,000.00", "500,000.00");
        list.famous("pi", "Pi", "3.14, the circle constant", "3.14");
        list.famous("pi-in-full", "Pi in full", "314,159.27, pi's first eight digits", "314,159.27");
        list.famous("tau", "Tau", "6.28, two pi", "6.28");
        list.famous("e", "Euler's number", "2.72, the base of natural logarithms", "2.72");
        list.famous("e-in-full", "e in full", "271,828.18, e's first eight digits", "271,828.18");
        list.famous("golden-ratio", "Golden ratio", "1.62, the golden ratio", "1.62");
        list.famous("golden-in-full", "Golden ratio in full", "161,803.40, the golden ratio's first digits", "161,803.40");
        list.famous("root-two", "Root two", "1.41, the square root of 2", "1.41");
        list.famous("root-two-in-full", "Root two in full", "141,421.36, the square root of 2's first digits", "141,421.36");
        list.famous("root-three", "Root three", "1.73, the square root of 3", "1.73");
        list.famous("gravity", "Gravity", "9.81, Earth's gravity in m/s²", "9.81");
        list.famous("avogadro", "Avogadro", "6.02, from Avogadro's number (6.02 × 10²³)", "6.02");
        list.famous("speed-of-light", "Speed of light", "299,792.46 km per second", "299,792.46");
        list.famous("speed-of-sound", "Speed of sound", "343.00, about the speed of sound in m/s", "343.00");
        list.famous("body-temperature", "Body temperature", "98.60 °F", "98.60");
        list.famousAny("boiling-point", "Boiling point", "212.00 °F or 100.00 °C, where water boils", "212.00", "212.00", "100.00");
        list.famous("freezing-point", "Freezing point", "32.00 °F, where water freezes", "32.00");
        list.famousSigned("absolute-cold", "Absolute cold", "-273.15 °C, the coldest possible temperature", "-273.15");
        list.famousSigned("absolute-cold-f", "Absolute cold (°F)", "-459.67 °F, the coldest possible temperature", "-459.67");
        list.famousSigned("crossover", "Crossover", "-40.00, where Celsius and Fahrenheit meet", "-40.00");
        list.famous("the-answer", "The answer", "42.00, the answer to life, the universe and everything", "42.00");
        list.famous("leet", "Leet", "1,337.00", "1,337.00");
        list.famous("error-404", "Error 404", "404.00, page not found", "404.00");
        list.famous("year-length", "Year length", "365.25, days in a year on average", "365.25");
        list.famous("ramanujan", "Ramanujan's number", "1,729.00, the famous taxicab number", "1,729.00");
        list.famous("kaprekar", "Kaprekar's constant", "6,174.00", "6,174.00");
        list.famous("minutes-in-a-year", "Minutes in a year", "525,600.00", "525,600.00");
        list.famous("seconds-in-a-day", "Seconds in a day", "86,400.00", "86,400.00");
        list.famous("everest", "Everest", "8,848.86, Mount Everest's height in metres", "8,848.86");
        list.famous("mile-in-feet", "A mile in feet", "5,280.00", "5,280.00");
        list.famous("moon-distance", "Moon distance", "384,400.00, the average km to the Moon", "384,400.00");
        list.famous("earth-circumference", "Around the Earth", "40,075.00, the Earth's circumference in km", "40,075.00");
        list.famous("concert-pitch", "Concert pitch", "440.00, the note A in Hz", "440.00");
        list.famous("marathon", "Marathon", "42.20, a marathon in km", "42.20");
        list.famous("gross", "A gross", "144.00, a dozen dozen", "144.00");
        list.famous("deck-of-cards", "Deck of cards", "52.00", "52.00");
        list.famous("tree-fiddy", "Tree fiddy", "3.50, the Loch Ness monster's favorite amount", "3.50");
        list.famous("gigawatts", "1.21 gigawatts", "1.21, the power a time machine needs", "1.21");
        list.famous("make-a-wish", "Make a wish", "11.11, as in 11:11", "11.11");
        list.famous("jenny", "867-5309", "Exactly 86,753.09, Jenny's phone number from the song", "86,753.09");
        list.famous("platform-nine-three-quarters", "Platform 9¾", "9.75, where the train to Hogwarts leaves", "9.75");

        addHiddenFamous(list);
        addFamousGroups(list);
        addFamousWholeNumbers(list);
        addRangesAndMasses(list);

        Set<Long> mirror = Set.copyOf(list.famousValues());
        list.addSigned(FAMOUS, "mirror-world", "Mirror world", "Any famous number, but negative", "-3.14",
                f -> f.negative() && mirror.contains(f.abs())).explain(Why.exactlySigned());

        addMissedFamous(list);
        addTierFillers(list);
        addObviousIdeas(list);
        addSimilarIdeas(list);
        addEvenStepFillersTwo(list);
        addEvenStepFillersThree(list);
        addThemeGaps(list);
    }

    // ---------------------------------------------------------------- missed ideas (added 2026-12-18)

    private static void addMissedFamous(CategoryList list) {
        list.add(FAMOUS, "movie-phone-number", "Movie phone number", "Reads like a fake movie number, 555-XXXX: seven digits starting 555",
                "55,588.86", f -> f.len() == 7 && f.digits().startsWith("555")).explain(Why.start(3));
        addWholeIn(list, "famous-address", "Famous address",
                "221 (B Baker Street), 1600 (Pennsylvania Avenue), 742 (Evergreen Terrace), 10 (Downing Street), 4 (Privet Drive) or 123 (Sesame Street)",
                "221.43", 221, 1_600, 742, 10, 4, 123);
    }

    // ---------------------------------------------------------------- batch 4 (added 2026-12-18)
    // None of these numbers appears anywhere else in the game (checked roll by roll).

    /** A famous number hidden somewhere in the digits. */
    private static void addHiddenFamous(CategoryList list) {
        list.add(FAMOUS, "moon-landing", "Moon landing", "Has 1969 in it, the year of the Moon landing", "719,690.44",
                f -> f.contains("1969")).explain(Why.contains("1969"));
        list.add(FAMOUS, "magic-trick", "Magic trick", "Has 1089 in it, the answer to the reverse-and-subtract trick",
                "210,893.17", f -> f.contains("1089")).explain(Why.contains("1089"));
        list.add(FAMOUS, "arabian-nights", "Arabian Nights", "Has 1001 in it, as in A Thousand and One Nights",
                "410,013.25", f -> f.contains("1001")).explain(Why.contains("1001"));
        list.add(FAMOUS, "munchhausen", "Münchhausen", "Has 3435 in it: 3³ + 4⁴ + 3³ + 5⁵ = 3,435", "534,350.82",
                f -> f.contains("3435")).explain(Why.contains("3435"));
        list.add(FAMOUS, "all-in-one", "All in one", "Has 2520 in it, the smallest number divisible by 1 to 10",
                "725,201.66", f -> f.contains("2520")).explain(Why.contains("2520"));
        list.add(FAMOUS, "golden-slice", "Golden slice", "Has 1618 in it, from the golden ratio (1.618...)", "51,618.23",
                f -> f.contains("1618")).explain(Why.contains("1618"));
        list.add(FAMOUS, "root-two-slice", "Root two slice", "Has 1414 in it, from the square root of 2 (1.414...)",
                "214,142.57", f -> f.contains("1414")).explain(Why.contains("1414"));
        list.add(FAMOUS, "kaprekar-inside", "Kaprekar inside", "Has 6174 in it, Kaprekar's constant", "361,740.12",
                f -> f.contains("6174")).explain(Why.contains("6174"));
        list.add(FAMOUS, "taxicab-inside", "Taxicab inside", "Has 1729 in it, Ramanujan's taxicab number", "817,290.55",
                f -> f.contains("1729")).explain(Why.contains("1729"));
        list.add(FAMOUS, "root-three-slice", "Root three slice", "Has 173205 in it, from the square root of 3 (1.73205...)",
                "173,205.08", f -> f.contains("173205")).explain(Why.contains("173205"));
        list.add(FAMOUS, "light-slice", "Light slice", "Has 299792 in it, from the speed of light (299,792 km/s)",
                "299,792.11", f -> f.contains("299792")).explain(Why.contains("299792"));
        list.add(FAMOUS, "avogadro-slice", "Avogadro slice", "Has 602214 in it, from Avogadro's number (6.02214 × 10²³)",
                "602,214.08", f -> f.contains("602214")).explain(Why.contains("602214"));
        list.add(FAMOUS, "gravity-slice", "Gravity slice", "Has 980665 in it, from standard gravity (9.80665 m/s²)",
                "980,665.00", f -> f.contains("980665")).explain(Why.contains("980665"));
        list.add(FAMOUS, "planck-slice", "Planck slice", "Has 662607 in it, from Planck's constant (6.62607 × 10⁻³⁴)",
                "966,260.73", f -> f.contains("662607")).explain(Why.contains("662607"));
        list.add(FAMOUS, "jennys-number", "Jenny's number", "Has 867530 in it, from the song 867-5309/Jenny",
                "867,530.95", f -> f.contains("867530")).explain(Why.contains("867530"));
        list.add(FAMOUS, "gamma-slice", "Gamma slice", "Has 577215 in it, from the Euler-Mascheroni constant (0.577215...)",
                "577,215.66", f -> f.contains("577215")).explain(Why.contains("577215"));
        list.add(FAMOUS, "ln-two-slice", "ln 2 slice", "Has 693147 in it, from the natural log of 2 (0.693147...)",
                "693,147.18", f -> f.contains("693147")).explain(Why.contains("693147"));
        list.add(FAMOUS, "feigenbaum-slice", "Feigenbaum slice", "Has 466920 in it, from the chaos constant (4.66920...)",
                "466,920.16", f -> f.contains("466920")).explain(Why.contains("466920"));
        list.add(FAMOUS, "root-five-slice", "Root five slice", "Has 223606 in it, from the square root of 5 (2.23606...)",
                "223,606.79", f -> f.contains("223606")).explain(Why.contains("223606"));
    }

    /** The whole part is in a set; any decimals. */
    private static void addWholeIn(CategoryList list, String id, String name, String description, String example,
                                   long... wholes) {
        Set<Long> set = new java.util.HashSet<>();
        for (long w : wholes) set.add(w);
        list.add(FAMOUS, id, name, description, example, f -> set.contains(f.whole()))
                .explain(Why.inSet(Why.Source.WHOLE_PART, set));
    }

    private static void addFamousGroups(CategoryList list) {
        addWholeIn(list, "history-book", "History book",
                "A famous year: 1066, 1215, 1492, 1776, 1789, 1865, 1903, 1914, 1945, 1969, 1989 or 2000",
                "1,492.10", 1_066, 1_215, 1_492, 1_776, 1_789, 1_865, 1_903, 1_914, 1_945, 1_969, 1_989, 2_000);
        addWholeIn(list, "calculator-word", "Calculator word",
                "Spells a word on an upside-down calculator: 710 OIL, 7108 BOIL, 5537 LESS, 3704 HOLE, 57738 BELLS, 77345 SHELL",
                "7,108.50", 710, 7_108, 5_537, 3_704, 57_738, 77_345);
        addWholeIn(list, "meme-numbers", "Meme numbers",
                "An internet meme: 21 (9 + 10), 42, 69, 100, 300 (this is Sparta!), 360 (no-scope), 404, 420, 789 (7 ate 9), 993 (1000 - 7), 1337, 1738, 2012, 9,001 (it's over 9,000!) or 69,420",
                "9,001.00", 21, 42, 69, 100, 300, 360, 404, 420, 789, 993, 1_337, 1_738, 2_012, 9_001, 69_420);
        addWholeIn(list, "anime-numbers", "Anime numbers",
                "An anime number: 7 (Team 7, the Dragon Balls), 12 (Twelve Kizuki), 25 (Pikachu), 28 (Akira), 79 (Gundam UC 0079), 151 (the original Pokédex), 287 (Hunter × Hunter exam), 845 (Attack on Titan), 993 (Tokyo Ghoul's 1000 - 7), 2112 (Doraemon's birth year), 4000 (Yu-Gi-Oh! life points) or 9001 (Dragon Ball Z: it's over 9,000!)",
                "845.12", 7, 12, 25, 28, 79, 151, 287, 845, 993, 2_112, 4_000, 9_001);
        addWholeIn(list, "pop-culture", "Pop culture",
                "42 (Hitchhiker's Guide), 66 (Order 66), 2001 (A Space Odyssey) or 2187 (Leia's cell in Star Wars)",
                "2,187.00", 42, 66, 2_001, 2_187);
        addWholeIn(list, "emergency-call", "Emergency call", "An emergency number: 911, 999 or 112", "911.04",
                911, 999, 112);
        addWholeIn(list, "bad-omen", "Bad omen", "An unlucky number: 4, 13 or 666", "666.66", 4, 13, 666);
    }

    private static void addFamousWholeNumbers(CategoryList list) {
        addWholeIn(list, "six-seven", "Six seven", "The whole part is 67 (six seven!)", "67.67", 67);
        addWholeIn(list, "catch-22", "Catch-22", "The whole part is 22, as in the novel", "22.84", 22);
        addWholeIn(list, "area-51", "Area 51", "The whole part is 51", "51.51", 51);
        addWholeIn(list, "route-66", "Route 66", "The whole part is 66", "66.60", 66);
        addWholeIn(list, "jumbo-jet", "Jumbo jet", "The whole part is 747", "747.40", 747);
        addWholeIn(list, "fahrenheit-451", "Fahrenheit 451", "The whole part is 451, as in the novel", "451.00", 451);
        addWholeIn(list, "nineteen-eighty-four", "Nineteen Eighty-Four", "The whole part is 1,984, as in the novel",
                "1,984.12", 1_984);
        addWholeIn(list, "zip-code-90210", "Zip code 90210", "The whole part is 90,210", "90,210.37", 90_210);
    }

    private static void addRangesAndMasses(CategoryList list) {
        list.addSigned(FAMOUS, "room-temperature", "Room temperature", "From 20.00 to 25.00 (°C), positive only", "21.50",
                f -> !f.negative() && f.hundredths() >= 2_000 && f.hundredths() <= 2_500).explain(Why.signed());
        list.addSigned(FAMOUS, "fever", "Fever", "From 100.40 to 104.00 (°F), positive only", "101.30",
                f -> !f.negative() && f.hundredths() >= 10_040 && f.hundredths() <= 10_400).explain(Why.signed());
        // Standard atomic masses of hydrogen (1.01) through calcium (40.08).
        Set<Long> masses = Set.of(101L, 400L, 694L, 901L, 1_081L, 1_201L, 1_401L, 1_600L, 1_900L, 2_018L,
                2_299L, 2_431L, 2_698L, 2_809L, 3_097L, 3_206L, 3_545L, 3_995L, 3_910L, 4_008L);
        list.add(FAMOUS, "atomic-mass", "Atomic mass", "The atomic mass of one of the first 20 elements: 1.01 (H), 12.01 (C), 40.08 (Ca) ...",
                "12.01", f -> masses.contains(f.abs())).explain(Why.exactly());
    }

    // ---------------------------------------------------------------- tier fillers (added 2026-12-19)

    private static void addTierFillers(CategoryList list) {
        addWholeIn(list, "milestone-birthday", "Milestone birthday", "The whole part is a big birthday: 13, 16, 18, 21, 30, 40, 50, 60, 65 or 100",
                "21.68", 13, 16, 18, 21, 30, 40, 50, 60, 65, 100);
        addWholeIn(list, "lost-numbers", "Lost numbers", "The whole part is one of the numbers from the show Lost: 4, 8, 15, 16, 23 or 42",
                "15.40", 4, 8, 15, 16, 23, 42);
        list.addSigned(FAMOUS, "bc-year", "BC year", "The whole part is a year BC: -1 to -3,000, any decimals",
                "-753.40", f -> f.negative() && f.whole() >= 1 && f.whole() <= 3_000).explain(Why.wholePart());
        list.addSigned(FAMOUS, "middle-ages", "Middle Ages", "The whole part is a year from 500 to 1500 (positive only)",
                "1,066.30", f -> !f.negative() && f.whole() >= 500 && f.whole() <= 1_500).explain(Why.signed());
    }

    // ---------------------------------------------------------------- obvious ideas (added 2026-12-19)

    private static void addObviousIdeas(CategoryList list) {
        addWholeIn(list, "time-units", "Time units",
                "The whole part is 7 (days a week), 12 (months), 24 (hours), 60 (minutes) or 365 (days a year)",
                "24.99", 7, 12, 24, 60, 365);
    }

    // ---------------------------------------------------------------- similar ideas (added 2026-12-19)

    private static void addSimilarIdeas(CategoryList list) {
        java.util.Set<Long> olympics = new java.util.HashSet<>();
        for (long y = 1896; y <= 2032; y += 4) if (y != 1916 && y != 1940 && y != 1944) olympics.add(y);
        list.add(FAMOUS, "olympic-year", "Olympic year", "The whole part is a Summer Olympics year, 1896 to 2032 (no Games in 1916, 1940 or 1944)",
                "1,908.26", f -> olympics.contains(f.whole())).explain(Why.wholePart());
        addWholeIn(list, "month-days", "Month days", "The whole part is 28, 29, 30 or 31, any decimals: the days in a month",
                "31.07", 28, 29, 30, 31);
    }

    // ---------------------------------------------------------------- even-step fillers, batch 2 (added 2026-12-19)

    private static void addEvenStepFillersTwo(CategoryList list) {
        list.add(FAMOUS, "nine-one-one", "Nine one one", "Has 911 in it", "4,911.20", f -> f.contains("911")).explain(Why.contains("911"));
        list.add(FAMOUS, "every-day", "Every day", "Has 365 in it", "13,650.42", f -> f.contains("365")).explain(Why.contains("365"));
        list.add(FAMOUS, "twenty-four-seven", "Twenty-four seven", "Has 247 in it, like 24/7", "2,470.15", f -> f.contains("247")).explain(Why.contains("247"));
        list.add(FAMOUS, "minute-of-the-day", "Minute of the day", "The whole part is 0 to 1,439, a minute of the day", "720.15",
                f -> f.whole() <= 1_439).explain(Why.wholePart());
        list.add(FAMOUS, "day-of-the-year", "Day of the year", "The whole part is 1 to 366, a day of the year", "256.08",
                f -> f.whole() >= 1 && f.whole() <= 366).explain(Why.wholePart());
    }

    // ---------------------------------------------------------------- even-step fillers, batch 3 (added 2026-12-19)

    private static void addEvenStepFillersThree(CategoryList list) {
        list.add(FAMOUS, "leap-year", "Leap year",
                "The whole part is a leap year: divisible by 4, but centuries only if divisible by 400, any decimals", "2,024.50",
                f -> f.whole() % 4 == 0 && (f.whole() % 100 != 0 || f.whole() % 400 == 0)).explain(Why.wholePart());
        String[] mirrorTimes = new String[23];
        for (int h = 1; h <= 23; h++) mirrorTimes[h - 1] = h + "." + (h < 10 ? "0" + h : "" + h);
        list.famousAny("mirror-time", "Mirror time", "Hour and minutes match on a 24-hour clock: 1.01, 12.12 ... 23.23", "12.12", mirrorTimes);
        list.famousAny("holiday-date", "Holiday date",
                "A holiday as month.day: 1.01, 2.14, 3.14, 3.17, 4.01, 7.04, 10.31, 11.11, 12.25 or 12.31", "12.25",
                "1.01", "2.14", "3.14", "3.17", "4.01", "7.04", "10.31", "11.11", "12.25", "12.31");
        list.famousAny("us-money", "US money", "A US coin or bill: 0.01, 0.05, 0.10, 0.25, 0.50, 1, 2, 5, 10, 20, 50 or 100", "0.25",
                "0.01", "0.05", "0.10", "0.25", "0.50", "1.00", "2.00", "5.00", "10.00", "20.00", "50.00", "100.00");
        list.famousAny("seconds-counts", "Seconds counts", "Seconds in a minute (60), hour (3,600), day (86,400) or week (604,800)", "3,600.00",
                "60.00", "3,600.00", "86,400.00", "604,800.00");
        list.famousAny("roman-pair", "Roman pair", "Written with a subtracting pair in Roman numerals: 4 (IV), 9 (IX), 40 (XL), 90 (XC), 400 (CD) or 900 (CM)",
                "40.00", "4.00", "9.00", "40.00", "90.00", "400.00", "900.00");
    }

    // ---------------------------------------------------------------- obvious gaps (added 2026-12-20)

    private static void addThemeGaps(CategoryList list) {
        list.add(FAMOUS, "triple-eight", "Triple eight", "Has 888 in it, the luckiest number in China", "218,882.40",
                f -> f.contains("888")).explain(Why.contains("888"));
        list.add(FAMOUS, "pi-inside", "Pi inside", "Has 314 in it, the start of pi", "52,314.07", f -> f.contains("314")).explain(Why.contains("314"));
        list.add(FAMOUS, "six-seven-inside", "Six seven inside", "Has 67 in it (six seven!)", "1,267.40",
                f -> f.contains("67")).explain(Why.contains("67"));
    }
}
