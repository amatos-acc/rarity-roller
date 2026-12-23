package com.alexander.roller.rarity;

import static com.alexander.roller.rarity.Theme.*;

import java.util.HashSet;
import java.util.Set;

/** Computers: programming, the web and screens. */
final class ComputerCategories {

    private ComputerCategories() {}

    static void addTo(CategoryList list) {
        list.add(COMPUTERS, "fizzbuzz", "FizzBuzz", "The digits, read as one number, divide by 15: Fizz (3) and Buzz (5)",
                "1,234.65", f -> f.abs() % 15 == 0).explain(Why.remainders(Why.Source.ALL_DIGITS, 3, 5));
        list.add(COMPUTERS, "ascii-letter", "ASCII letter",
                "The whole part is a letter's ASCII code: 65 to 90 (A to Z) or 97 to 122 (a to z)", "74.34",
                f -> (f.whole() >= 65 && f.whole() <= 90) || (f.whole() >= 97 && f.whole() <= 122)).explain(Why.wholePart());
        list.add(COMPUTERS, "java-max-int", "Java max int", "Has 214748 in it, from 2,147,483,647, the largest int in Java",
                "821,474.81", f -> f.contains("214748")).explain(Why.contains("214748"));
        addWholeIn(list, "screen-resolution", "Screen resolution",
                "The whole part is a screen resolution: 480, 720, 1,080, 1,440 or 2,160 (p)", "1,080.46",
                480, 720, 1_080, 1_440, 2_160);
        // Moved here from Famous numbers.
        addWholeIn(list, "status-code", "Status code",
                "A web status code: 100, 200, 201, 301, 302, 400, 401, 403, 404, 418 (I'm a teapot), 500 or 503",
                "418.62", 100, 200, 201, 301, 302, 400, 401, 403, 404, 418, 500, 503);
        addWholeIn(list, "open-port", "Open port", "A network port: 21, 22, 23, 25, 53, 80, 443, 3000, 3306, 5432 or 8080",
                "443.21", 21, 22, 23, 25, 53, 80, 443, 3_000, 3_306, 5_432, 8_080);
        addEvenStepFillers(list);
        addEvenStepFillersTwo(list);
        addEvenStepFillersThree(list);
        addEvenStepFillersFour(list);
    }

    /** The whole part is in a set; any decimals. */
    private static void addWholeIn(CategoryList list, String id, String name, String description, String example,
                                   long... wholes) {
        Set<Long> set = new HashSet<>();
        for (long w : wholes) set.add(w);
        list.add(COMPUTERS, id, name, description, example, f -> set.contains(f.whole()))
                .explain(Why.inSet(Why.Source.WHOLE_PART, set));
    }

    // ---------------------------------------------------------------- even-step fillers (added 2026-12-19)

    private static void addEvenStepFillers(CategoryList list) {
        list.addSigned(COMPUTERS, "sixteen-bit", "Sixteen-bit", "Fits a signed 16-bit number: -32,768.00 to 32,767.99", "-32,768.00",
                f -> f.negative() ? f.whole() < 32_768 || (f.whole() == 32_768 && f.dec() == 0) : f.whole() <= 32_767).explain(Why.signed());
    }

    // ---------------------------------------------------------------- even-step fillers, batch 2 (added 2026-12-19)

    private static void addEvenStepFillersTwo(CategoryList list) {
        list.add(COMPUTERS, "not-found", "Not found", "Has 404 in it, the web's page-not-found code", "1,404.50", f -> f.contains("404")).explain(Why.contains("404"));
        list.add(COMPUTERS, "byte-sized", "Byte sized", "The whole part is 0 to 255, what one byte can hold", "255.40", f -> f.whole() <= 255).explain(Why.wholePart());
    }

    // ---------------------------------------------------------------- even-step fillers, batch 3 (added 2026-12-19)

    private static void addEvenStepFillersThree(CategoryList list) {
        list.exactly(COMPUTERS, "modem-speed", "Modem speed", "A dial-up modem speed in bits per second: 300, 1,200, 2,400, 9,600, 14,400, 28,800, 33,600, 56,000 or 115,200",
                "56,000.00", "300.00", "1,200.00", "2,400.00", "9,600.00", "14,400.00", "28,800.00", "33,600.00", "56,000.00", "115,200.00");
        list.exactly(COMPUTERS, "frame-rate", "Frame rate", "A video frame rate: 23.98, 24, 25, 29.97, 30, 50, 59.94 or 60", "29.97",
                "23.98", "24.00", "25.00", "29.97", "30.00", "50.00", "59.94", "60.00");
        list.exactly(COMPUTERS, "integer-limits", "Integer limits", "The biggest number a computer type can hold: 127, 255, 32,767 or 65,535",
                "32,767.00", "127.00", "255.00", "32,767.00", "65,535.00");
        list.exactly(COMPUTERS, "floppy-disk", "Floppy disk", "8.00, 5.25 or 3.50 (disk sizes in inches) or 1.44 (MB on a 3.5-inch disk)", "1.44",
                "8.00", "5.25", "3.50", "1.44");
    }

    // ---------------------------------------------------------------- even-step fillers, batch 4 (added 2026-12-19)

    private static void addEvenStepFillersFour(CategoryList list) {
        String[] capitals = new String[26];
        for (int k = 0; k < 26; k++) capitals[k] = (65 + k) + ".00";
        list.exactly(COMPUTERS, "ascii-capital", "ASCII capital", "65 to 90, exactly: the computer codes for A to Z", "65.00", capitals);
        list.exactly(COMPUTERS, "http-status", "HTTP status", "A web status code, exactly: 200 (OK), 301 (moved), 404 (not found), 418 (I'm a teapot), 500 (server error) and 23 more",
                "418.00", "100.00", "101.00", "200.00", "201.00", "202.00", "204.00", "206.00", "301.00", "302.00", "303.00", "304.00", "307.00",
                "308.00", "400.00", "401.00", "403.00", "404.00", "405.00", "408.00", "409.00", "410.00", "418.00", "429.00", "500.00",
                "501.00", "502.00", "503.00", "504.00");
        list.exactly(COMPUTERS, "famous-port", "Famous port", "A well-known network port, exactly: 22 (SSH), 80 (web), 443 (secure web), 3306 (MySQL), 8080 and 16 more",
                "443.00", "21.00", "22.00", "23.00", "25.00", "53.00", "67.00", "80.00", "110.00", "123.00", "143.00", "443.00", "465.00",
                "587.00", "993.00", "995.00", "3,306.00", "3,389.00", "5,432.00", "6,379.00", "8,080.00", "27,017.00");
    }
}
