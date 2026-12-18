package com.alexander.roller.rarity;

import static com.alexander.roller.rarity.Theme.*;

import java.util.Set;

/** Famous numbers: exact values like 3.14 or -273.15. */
final class FamousNumberCategories {

    private FamousNumberCategories() {}

    static void addTo(CategoryList list) {
        list.add(FAMOUS, "absolute-zero", "Absolute zero", "Exactly 0.00", "0.00", f -> f.abs() == 0);
        list.famous("the-edge", "The edge", "Exactly 1,000,000.00 or -1,000,000.00", "1,000,000.00");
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
        list.famous("boiling-point", "Boiling point", "212.00 °F, where water boils", "212.00");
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

        Set<Long> mirror = Set.copyOf(list.famousValues());
        list.addSigned(FAMOUS, "mirror-world", "Mirror world", "Any famous number, but negative", "-3.14",
                f -> f.negative() && mirror.contains(f.abs()));
    }
}
