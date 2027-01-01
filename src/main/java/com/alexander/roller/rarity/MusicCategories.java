package com.alexander.roller.rarity;

import static com.alexander.roller.rarity.Theme.MUSIC;

import java.util.HashSet;
import java.util.Set;

/** Music (added 2026-12-31): notes, chords, scales, tempos and pitches. */
final class MusicCategories {

    private MusicCategories() {
    }

    /** The 88 piano notes' frequencies to the cent, in hundredths (A4 = 440.00 Hz, equal temperament). */
    private static final Set<Long> PIANO = new HashSet<>();
    static {
        for (int key = 1; key <= 88; key++) PIANO.add(Math.round(440 * Math.pow(2, (key - 49) / 12.0) * 100));
    }

    private static final Set<Long> GUITAR = Set.of(8_241L, 11_000L, 14_683L, 19_600L, 24_694L, 32_963L);

    static void addTo(CategoryList list) {
        list.add(MUSIC, "major-chord", "Major chord", "Has a 1, a 3 and a 5 (the notes of a major chord)", "31,562.08",
                f -> f.count(1) > 0 && f.count(3) > 0 && f.count(5) > 0).explain(Why.counts(1, 3, 5));
        list.add(MUSIC, "do-re-mi", "Do-re-mi", "Only the digits 1 to 7, the seven notes of a scale", "1,726,453.21",
                f -> f.minDigit() >= 1 && f.maxDigit() <= 7).explain(Why.sorted());
        list.add(MUSIC, "time-signature", "Time signature", "Ends in .22, .24, .34, .44 or .68: 2/2, 2/4, 3/4, 4/4 or 6/8 time",
                "48,105.34", f -> f.dec() == 22 || f.dec() == 24 || f.dec() == 34 || f.dec() == 44 || f.dec() == 68).explain(Why.decimals());
        list.add(MUSIC, "full-scale", "Full scale", "Has every digit from 1 to 7", "1,726,453.08",
                f -> { for (int d = 1; d <= 7; d++) if (f.count(d) == 0) return false; return true; })
                .explain(Why.counts(1, 2, 3, 4, 5, 6, 7));
        list.add(MUSIC, "three-chords", "Three chords", "Has 145 in it: chords I, IV and V", "1,452,803.66",
                f -> f.contains("145")).explain(Why.contains("145"));
        list.add(MUSIC, "tuning-fork", "Tuning fork", "Has 440 in it, the A that orchestras tune to", "1,044,078.21",
                f -> f.contains("440")).explain(Why.contains("440"));
        list.add(MUSIC, "pop-progression", "Pop progression", "Has 1564 in it: chords I, V, vi and IV", "1,156,409.72",
                f -> f.contains("1564")).explain(Why.contains("1564"));
        list.add(MUSIC, "decrescendo", "Decrescendo", "Five digits or more, and they never go up, like 9,874.42", "98,744.20",
                f -> f.whole() >= 100 && monotone(f, -1)).explain(Why.steps());
        list.add(MUSIC, "crescendo", "Crescendo", "Five digits or more, and they never go down, like 1,123,557.89", "1,123,557.89",
                f -> f.whole() >= 100 && monotone(f, 1)).explain(Why.steps());
        list.addSigned(MUSIC, "top-forty", "Top 40", "The whole part is 1 to 40, a chart position (positive only)", "23.81",
                f -> !f.negative() && f.whole() >= 1 && f.whole() <= 40).explain(Why.signed());
        list.addSigned(MUSIC, "record-speed", "Record speed", "The whole part is 33, 45 or 78, a record's speed in RPM (positive only)",
                "45.12", f -> !f.negative() && (f.whole() == 33 || f.whole() == 45 || f.whole() == 78)).explain(Why.signed());
        list.add(MUSIC, "on-pitch", "On pitch", "A piano note's frequency in Hz, to the cent: 27.50, 261.63 (middle C), 440.00 ... 4,186.01",
                "261.63", f -> PIANO.contains(f.abs())).explain(Why.exactly());
        list.add(MUSIC, "perfect-fifth", "Perfect fifth", "The whole part is 1½ times the decimals, like 66.44, the ratio of a perfect fifth",
                "66.44", f -> f.dec() > 0 && f.whole() * 2 == f.dec() * 3L).explain(Why.wholeAndDecimals());
        list.add(MUSIC, "guitar-string", "Guitar string",
                "An open guitar string's pitch in Hz: 82.41, 110.00, 146.83, 196.00, 246.94 or 329.63", "196.00",
                f -> GUITAR.contains(f.abs())).explain(Why.exactly());
        list.exactly(MUSIC, "middle-c", "Middle C", "261.63, middle C in Hz", "261.63", "261.63");
    }

    /** True if the digits never go down (direction 1) or never go up (direction -1). */
    private static boolean monotone(RollFacts f, int direction) {
        for (int i = 1; i < f.len(); i++) if ((f.digit(i) - f.digit(i - 1)) * direction < 0) return false;
        return true;
    }
}
