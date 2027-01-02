package com.alexander.roller.rarity;

import static com.alexander.roller.rarity.Theme.CLOCK;

import java.util.Set;

/**
 * Clock and calendar (added 2026-12-31). "The last four digits" means the whole part's last
 * four, read as a 24-hour time (hhmm) or a date; rules that read them need a whole part of
 * at least 1,000, so every digit they read is really there.
 */
final class ClockCategories {

    private ClockCategories() {
    }

    private static final int[] DAYS = {0, 31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31};

    /** Real time-zone offsets, hours.minutes, in hundredths with their sign. */
    private static final Set<Long> ZONES = Set.of(-1200L, -1100L, -1000L, -930L, -900L, -800L, -700L, -600L, -500L, -400L,
            -330L, -300L, -200L, -100L, 0L, 100L, 200L, 300L, 330L, 400L, 430L, 500L, 530L, 545L, 600L, 630L, 700L, 800L,
            845L, 900L, 930L, 1000L, 1030L, 1100L, 1200L, 1245L, 1300L, 1400L);

    static void addTo(CategoryList list) {
        list.add(CLOCK, "twenty-four-hour-time", "24-hour time", "The last four digits are a real time, 00:00 to 23:59, like 1,231,845.07 (18:45)",
                "1,231,845.07", f -> time(f) >= 0).explain(clock());
        list.add(CLOCK, "day-month-date", "Day-month date", "The last four digits are a real date, day then month: 3112 = 31 December",
                "403,112.58", ClockCategories::dayMonth).explain(lastFour("a day and a month"));
        list.add(CLOCK, "night-owl", "Night owl", "The last four digits are a time from 00:00 to 03:59, like 1,240,217.66 (02:17)",
                "1,240,217.66", f -> time(f) >= 0 && time(f) < 400).explain(clock());
        list.add(CLOCK, "date-code", "Date code", "The last six digits of the whole part are a real date, year, month, day: 261231 = 2026-12-31",
                "1,261,231.40", ClockCategories::dateCode).explain(Why.say(f -> f.whole() < 100_000 ? "The whole part has fewer than six digits."
                : "The whole part's last six digits are " + String.format("%06d", f.whole() % 1_000_000) + ": year "
                + String.format("%02d", f.whole() % 1_000_000 / 10_000) + ", month " + String.format("%02d", f.whole() % 10_000 / 100)
                + ", day " + String.format("%02d", f.whole() % 100) + (dateCode(f) ? ", a real date." : ", not a real date.")));
        list.add(CLOCK, "early-bird", "Early bird", "The last four digits are a time from 04:00 to 06:59, like 1,380,545.21 (05:45)",
                "1,380,545.21", f -> time(f) >= 400 && time(f) < 700).explain(clock());
        list.add(CLOCK, "quarter-hour", "Quarter hour", "The last four digits are a time on :00, :15, :30 or :45, like 1,041,930.12",
                "1,041,930.12", f -> time(f) >= 0 && time(f) % 100 % 15 == 0).explain(clock());
        list.add(CLOCK, "week-and-day", "Week and day",
                "The whole part's last two digits are a week (01 to 52) and the decimals a day of it (.01 to .07), like 1,415.03",
                "1,415.03", f -> f.whole() % 100 >= 1 && f.whole() % 100 <= 52 && f.dec() >= 1 && f.dec() <= 7).explain(Why.lastTwoAndDecimals());
        list.add(CLOCK, "on-the-hour", "On the hour", "The last four digits are a time on the hour, like 1,340,700.55 (07:00)",
                "1,340,700.55", f -> time(f) >= 0 && time(f) % 100 == 0).explain(clock());
        list.add(CLOCK, "palindrome-timestamp", "Palindrome timestamp",
                "Reads as a time hh:mm:ss that reads the same both ways, like 1,233.21 = 12:33:21", "1,233.21",
                f -> {
                    if (f.whole() / 100 >= 24 || f.whole() % 100 >= 60 || f.dec() >= 60) return false;
                    String t = String.format("%06d", f.whole() * 100 + f.dec());
                    return new StringBuilder(t).reverse().toString().equals(t);
                }).explain(Why.wholeAndDecimals().then(Why.say(f -> String.format("Read as a time: %02d:%02d:%02d.", f.whole() / 100, f.whole() % 100, f.dec()))));
        list.add(CLOCK, "palindrome-time", "Palindrome time", "The last four digits are a time that reads the same both ways, like 12:21 or 23:32",
                "481,221.09", f -> time(f) >= 0 && time(f) / 1000 == time(f) % 10 && time(f) / 100 % 10 == time(f) / 10 % 10)
                .explain(clock());
        list.add(CLOCK, "one-to-midnight", "One to midnight", "Has 2359 in it, one minute before midnight", "1,623,591.08",
                f -> f.contains("2359")).explain(Why.contains("2359"));
        list.add(CLOCK, "y2k", "Y2K", "Has 2000 in it, the year 2000", "1,200,041.37", f -> f.contains("2000")).explain(Why.contains("2000"));
        list.add(CLOCK, "midnight", "Midnight", "The last four digits are 0000 or 2400", "1,472,400.18",
                f -> f.whole() >= 1_000 && (f.whole() % 10_000 == 0 || f.whole() % 10_000 == 2_400)).explain(lastFour("midnight"));
        list.add(CLOCK, "high-noon", "High noon", "The last four digits are 1200", "1,061,200.93",
                f -> f.whole() >= 1_000 && f.whole() % 10_000 == 1_200).explain(lastFour("noon"));
        list.addSigned(CLOCK, "time-zone", "Time zone",
                "A real time-zone offset in hours.minutes, -12.00 to 14.00, like 5.30 (India) or -3.30 (Newfoundland)", "5.30",
                f -> ZONES.contains(f.hundredths())).explain(Why.signed());
        list.exactly(CLOCK, "lunar-month", "Lunar month", "29.53, the days from one full moon to the next", "29.53", "29.53");
    }

    /** The last four digits of the whole part as hhmm if they are a real 24-hour time, else -1. */
    private static int time(RollFacts f) {
        if (f.whole() < 1_000) return -1;
        int t = (int) (f.whole() % 10_000);
        return t / 100 <= 23 && t % 100 <= 59 ? t : -1;
    }

    private static boolean dayMonth(RollFacts f) {
        if (f.whole() < 1_000) return false;
        int t = (int) (f.whole() % 10_000), day = t / 100, month = t % 100;
        return month >= 1 && month <= 12 && day >= 1 && day <= DAYS[month];
    }

    private static boolean dateCode(RollFacts f) {
        if (f.whole() < 100_000) return false;
        int t = (int) (f.whole() % 1_000_000), year = t / 10_000, month = t / 100 % 100, day = t % 100;
        if (month < 1 || month > 12 || day < 1) return false;
        int max = month == 2 && year % 4 != 0 ? 28 : DAYS[month];
        return day <= max;
    }

    /** Reads the last four digits as a 24-hour clock, like 2460 = 24:60 (not a real time). */
    private static Explainer clock() {
        Explainer has = (f, out) -> {
            int t = (int) (f.whole() % 10_000);
            out.has(f.whole() < 1_000 ? "under four whole digits"
                    : String.format("%02d:%02d", t / 100, t % 100) + (time(f) >= 0 ? "" : " (not a real time)"));
        };
        return has.then(Why.say(f -> {
            if (f.whole() < 1_000) return "The whole part has fewer than four digits.";
            int t = (int) (f.whole() % 10_000);
            return "The whole part's last four digits are " + String.format("%04d", t) + ", which reads as "
                    + String.format("%02d:%02d", t / 100, t % 100) + (time(f) >= 0 ? " on a 24-hour clock." : ", not a real time.");
        }));
    }

    private static Explainer lastFour(String what) {
        Explainer has = (f, out) -> out.has(f.whole() < 1_000 ? "under four whole digits" : "last four " + String.format("%04d", f.whole() % 10_000));
        return has.then(Why.say(f -> f.whole() < 1_000 ? "The whole part has fewer than four digits."
                : "The whole part's last four digits are " + String.format("%04d", f.whole() % 10_000) + ", read as " + what + "."));
    }
}
