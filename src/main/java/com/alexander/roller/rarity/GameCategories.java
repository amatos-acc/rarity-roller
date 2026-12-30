package com.alexander.roller.rarity;

import static com.alexander.roller.rarity.Theme.*;

import java.util.HashSet;
import java.util.Set;

/** Games: dice, cards, chess, board games, sports and video games. */
final class GameCategories {

    private GameCategories() {}

    static void addTo(CategoryList list) {
        addDice(list);
        addCardsAndBoards(list);
        addSports(list);
        addVideoGames(list);
        addTierFillers(list);
        addObviousIdeas(list);
        addSimilarIdeas(list);
        addEvenStepFillers(list);
        addEvenStepFillersTwo(list);
        addEvenStepFillersThree(list);
    }

    /** The whole part is in a set; any decimals. */
    private static void addWholeIn(CategoryList list, String id, String name, String description, String example,
                                   long... wholes) {
        Set<Long> set = new HashSet<>();
        for (long w : wholes) set.add(w);
        list.add(GAMES, id, name, description, example, f -> set.contains(f.whole()))
                .explain(Why.inSet(Why.Source.WHOLE_PART, set));
    }

    private static boolean isDieFace(int digit) {
        return digit >= 1 && digit <= 6;
    }

    private static void addDice(CategoryList list) {
        list.add(GAMES, "seven-out", "Seven out", "The decimals are two dice that add up to 7: .16, .25, .34, .43, .52 or .61",
                "743,143.43", f -> isDieFace(f.tenths()) && isDieFace(f.hundredthsDigit())
                        && f.tenths() + f.hundredthsDigit() == 7).explain(Why.decimals());
        list.add(GAMES, "dice-only", "Dice only", "Every digit could be a die face, 1 to 6", "366,425.14",
                f -> f.allDigits(GameCategories::isDieFace)).explain(Why.everyDigit("1 to 6", x -> x >= 1 && x <= 6));
        list.add(GAMES, "snake-eyes-or-boxcars", "Snake eyes or boxcars", "Ends in .11 or .66, a double 1 or double 6 on two dice",
                "31,615.11", f -> f.dec() == 11 || f.dec() == 66).explain(Why.decimals());
        addWholeIn(list, "critical-roll", "Critical roll", "The whole part is 20 or 1: a natural 20 or a natural 1 on a d20",
                "20.13", 20, 1);
        list.add(GAMES, "domino", "Domino", "Looks like a domino tile: 0.ab with both digits 0 to 6", "0.25",
                f -> f.whole() == 0 && f.tenths() <= 6 && f.hundredthsDigit() <= 6).explain(Why.wholeAndDecimals());
    }

    private static void addCardsAndBoards(CategoryList list) {
        list.add(GAMES, "lottery-ticket", "Lottery ticket", "The last eight digits read in pairs are four different lottery numbers from 01 to 49: 34|13|10|30",
                "341,310.30", f -> {
                    if (f.len() < 8) return false;
                    Set<Integer> picked = new HashSet<>();
                    for (int i = Why.eightFrom(f); i < f.len(); i += 2) {
                        int ball = f.digit(i) * 10 + f.digit(i + 1);
                        if (ball < 1 || ball > 49 || !picked.add(ball)) return false;
                    }
                    return true;
                }).explain(Why.lastEightPairs());
        addWholeIn(list, "blackjack", "Blackjack", "The whole part is 21", "21.46", 21);
        list.add(GAMES, "grandmaster", "Grandmaster", "The whole part is a grandmaster chess rating, 2,500 to 2,899", "2,534.03",
                f -> f.whole() >= 2_500 && f.whole() <= 2_899).explain(Why.wholePart());
        list.add(GAMES, "2800-club", "2800 club", "The whole part is a world-champion chess rating, 2,800 to 2,899", "2,835.00",
                f -> f.whole() >= 2_800 && f.whole() <= 2_899).explain(Why.wholePart());
        addWholeIn(list, "board-game-numbers", "Board game numbers",
                "32 (chess pieces), 50 (Scrabble bingo), 64 (chessboard squares), 100 (Scrabble tiles), 200 (pass Go), 361 (Go board points) or 1500 (Monopoly starting cash)",
                "361.08", 32, 50, 64, 100, 200, 361, 1_500);
        list.add(GAMES, "chess-expert", "Chess expert", "The whole part is an expert chess rating, 2,000 to 2,199", "2,077.39",
                f -> f.whole() >= 2_000 && f.whole() <= 2_199).explain(Why.wholePart());
        addWholeIn(list, "piece-values", "Piece values",
                "The whole part is a chess piece's value: 1 (pawn), 3 (knight, bishop), 5 (rook) or 9 (queen)", "9.47", 1, 3, 5, 9);
        addWholeIn(list, "eight-queens", "Eight queens",
                "The whole part is 92, the ways to place 8 queens on a chessboard so none can attack another", "92.53", 92);
        addWholeIn(list, "face-card", "Face card", "The whole part is 11, 12 or 13: jack, queen or king", "12.55", 11, 12, 13);
        addWholeIn(list, "property-price", "Property price",
                "The whole part is a Monopoly property price: 60, 100, 120, 140, 150, 160, 180, 200, 220, 240, 260, 280, 300, 320, 350 or 400",
                "240.15", 60, 100, 120, 140, 150, 160, 180, 200, 220, 240, 260, 280, 300, 320, 350, 400);
        list.add(GAMES, "ability-score", "Ability score", "The whole part is a D&D ability score, 3 to 18", "16.31",
                f -> f.whole() >= 3 && f.whole() <= 18).explain(Why.wholePart());
        addWholeIn(list, "gods-number", "God's number", "The whole part is 20: any Rubik's cube can be solved in 20 moves",
                "20.63", 20);
    }

    private static void addSports(CategoryList list) {
        addWholeIn(list, "team-size", "Team size",
                "Players on a team: 5 (basketball), 6 (volleyball, hockey), 9 (baseball), 11 (soccer, cricket) or 15 (rugby)",
                "11.42", 5, 6, 9, 11, 15);
        addWholeIn(list, "tennis-score", "Tennis score", "The whole part is 15, 30 or 40", "40.80", 15, 30, 40);
        addWholeIn(list, "full-time", "Full time", "The whole part is 90, the minutes in a soccer match", "90.59", 90);
        addWholeIn(list, "par-for-the-course", "Par for the course", "The whole part is 72, par for most golf courses",
                "72.13", 72);
        list.add(GAMES, "century-break", "Century break", "The whole part is a snooker century break, 100 to 147", "128.13",
                f -> f.whole() >= 100 && f.whole() <= 147).explain(Why.wholePart());
        list.add(GAMES, "two-hundred-game", "200 game", "The whole part is a 200-something bowling score, 200 to 299", "274.24",
                f -> f.whole() >= 200 && f.whole() <= 299).explain(Why.wholePart());
        addWholeIn(list, "jersey-number", "Jersey number", "The whole part is a legendary jersey number: 7, 10, 23, 24 or 99",
                "23.64", 7, 10, 23, 24, 99);
        addWholeIn(list, "darts-finish", "Darts finish", "The whole part is 501 (the starting score) or 170 (the biggest checkout)",
                "170.10", 501, 170);
        list.addSigned(GAMES, "under-par", "Under par", "Exactly -1.00 to -18.00: a golf score under par", "-7.00",
                f -> f.negative() && f.isWhole() && f.whole() >= 1 && f.whole() <= 18).explain(Why.signed());
        // Men's athletics world records, as of 2026.
        Set<Long> records = Set.of(958L, 1_919L, 4_303L, 245L, 895L, 1_829L);
        list.add(GAMES, "world-record", "World record",
                "A men's athletics world record: 9.58 (100 m), 19.19 (200 m), 43.03 (400 m), 2.45 (high jump), 8.95 (long jump) or 18.29 (triple jump)",
                "9.58", f -> records.contains(f.abs())).explain(Why.exactly());
    }

    private static void addVideoGames(CategoryList list) {
        addWholeIn(list, "video-game-numbers", "Video game numbers",
                "99 (max level), 255 (8-bit max), 256 (Pac-Man's glitched level), 999 or 9,999 (max HP and damage)",
                "255.64", 99, 255, 256, 999, 9_999);
    }

    // ---------------------------------------------------------------- tier fillers (added 2026-12-19)

    /** Knight moves on a phone keypad (1 2 3 / 4 5 6 / 7 8 9 / _ 0 _); 5 has none. */
    private static final int[][] KNIGHT_MOVES = {{4, 6}, {6, 8}, {7, 9}, {4, 8}, {0, 3, 9}, {}, {0, 1, 7}, {2, 6}, {1, 3}, {2, 4}};

    private static boolean knightMove(int from, int to) {
        for (int m : KNIGHT_MOVES[from]) if (m == to) return true;
        return false;
    }

    private static void addTierFillers(CategoryList list) {
        list.add(GAMES, "2048-tile", "2048 tile", "Has 2048 in it, the tile you chase in the game 2048", "120,483.75",
                f -> f.contains("2048")).explain(Why.contains("2048"));
        list.add(GAMES, "phone-line", "Phone line",
                "Contains a column or diagonal of a phone keypad: 147, 258, 369, 159 or 357, either way round",
                "4,015,920.36", f -> phoneLineAt(f.digits()) >= 0).explain(Why.phoneLine());
        list.add(GAMES, "knight-dialer", "Knight dialer", "Each digit is a chess knight's move from the last one on a phone keypad",
                "167,616.06", f -> {
                    if (f.len() < 3) return false;
                    for (int i = 1; i < f.len(); i++) if (!knightMove(f.digit(i - 1), f.digit(i))) return false;
                    return true;
                }).explain(Why.knightMoves());
        list.addSigned(GAMES, "golf-course", "Golf course", "6,000 to 7,500 (yards), the length of an 18-hole course (positive only)",
                "7,200.50", f -> !f.negative() && f.abs() >= 600_000 && f.abs() <= 750_000).explain(Why.signed());
    }

    // ---------------------------------------------------------------- obvious ideas (added 2026-12-19)

    private static void addObviousIdeas(CategoryList list) {
        list.add(GAMES, "roulette", "Roulette", "The whole part is 0 to 36, a pocket on a roulette wheel", "17.29",
                f -> f.whole() <= 36).explain(Why.wholePart());
    }

    // ---------------------------------------------------------------- similar ideas (added 2026-12-19)

    private static void addSimilarIdeas(CategoryList list) {
        addWholeIn(list, "dice-shapes", "Dice shapes", "The whole part is a die's number of sides: 4, 6, 8, 10, 12 or 20",
                "20.45", 4, 6, 8, 10, 12, 20);
        addWholeIn(list, "perfect-score", "Perfect score", "The whole part is a perfect score, any decimals: 147 (snooker), 180 (darts) or 300 (bowling)",
                "147.44", 147, 180, 300);
        list.add(GAMES, "rubiks-slice", "Rubik's slice", "Has 432520 in it, from the 43,252,003,274,489,856,000 positions of a Rubik's cube",
                "184,325.20", f -> f.contains("432520")).explain(Why.contains("432520"));
    }

    // ---------------------------------------------------------------- even-step fillers (added 2026-12-19)

    private static void addEvenStepFillers(CategoryList list) {
        list.addSigned(GAMES, "marathon-run", "Marathon run", "0 to 42,195, the metres in a marathon (positive only)",
                "42,195.00", f -> !f.negative() && f.abs() <= 4_219_500).explain(Why.signed());
    }

    // ---------------------------------------------------------------- even-step fillers, batch 2 (added 2026-12-19)

    private static void addEvenStepFillersTwo(CategoryList list) {
        list.add(GAMES, "blackjack-digits", "Blackjack digits", "Digits add up to exactly 21", "9,840.00", f -> f.sum() == 21).explain(Why.digitSum());
        list.addSigned(GAMES, "bowling-score", "Bowling score", "The whole part is 0 to 300, a possible bowling score (positive only)",
                "187.25", f -> !f.negative() && f.whole() <= 300).explain(Why.signed());
        list.addSigned(GAMES, "darts-visit", "Darts visit", "The whole part is 0 to 180, what three darts can score (positive only)",
                "140.60", f -> !f.negative() && f.whole() <= 180).explain(Why.signed());
    }

    // ---------------------------------------------------------------- even-step fillers, batch 3 (added 2026-12-19)

    private static void addEvenStepFillersThree(CategoryList list) {
        list.addSigned(GAMES, "golf-hole", "Golf hole", "The whole part is 100 to 600, a golf hole's length in yards (positive only)", "425.30",
                f -> !f.negative() && f.whole() >= 100 && f.whole() <= 600).explain(Why.signed());
        list.addSigned(GAMES, "piano-keys", "Piano keys", "The whole part is 1 to 88, a key on a piano (positive only)", "88.00",
                f -> !f.negative() && f.whole() >= 1 && f.whole() <= 88).explain(Why.signed());
        list.add(GAMES, "pool-ball", "Pool ball", "The whole part is 1 to 15, a numbered pool ball", "8.25", f -> f.whole() >= 1 && f.whole() <= 15).explain(Why.wholePart());
        list.add(GAMES, "dartboard", "Dartboard", "The whole part is on a dartboard: 1 to 20, 25 (outer bull) or 50 (bullseye)", "25.10",
                f -> (f.whole() >= 1 && f.whole() <= 20) || f.whole() == 25 || f.whole() == 50).explain(Why.wholePart());
        list.exactly(GAMES, "track-race", "Track race", "A running race in metres: 100, 200, 400, 800, 1,500, 5,000 or 10,000", "1,500.00",
                "100.00", "200.00", "400.00", "800.00", "1,500.00", "5,000.00", "10,000.00");
    }

    /** The keypad's columns and diagonals (rows are counting runs, covered elsewhere), both ways round. */
    static final String[] PHONE_LINES = {"147", "741", "258", "852", "369", "963", "159", "951", "357", "753"};

    /** Where the first keypad line starts in the digits, or -1. */
    static int phoneLineAt(String digits) {
        int best = -1;
        for (String line : PHONE_LINES) {
            int at = digits.indexOf(line);
            if (at >= 0 && (best < 0 || at < best)) best = at;
        }
        return best;
    }
}
