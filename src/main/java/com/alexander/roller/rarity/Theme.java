package com.alexander.roller.rarity;

/** Groups for listing categories. */
public enum Theme {
    SIGN_AND_SIZE("Sign and size"),
    DECIMALS("Decimals"),
    DIGIT_PATTERNS("Digit patterns"),
    DIGIT_MIX("Digit mix"),
    DIVISIBILITY("Divisibility"),
    ROUND_NUMBERS("Round numbers"),
    MATH("Math"),
    FAMOUS("Famous numbers"),
    GAMES("Games"),
    SCIENCE("Science and nature"),
    COMPUTERS("Computers"),
    SHAPES("Shapes"),
    CLOCK("Clock and calendar"),
    MUSIC("Music");

    private final String label;

    Theme(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }
}
