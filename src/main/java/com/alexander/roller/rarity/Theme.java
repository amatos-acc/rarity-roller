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
    LIVE("Live"),
    FAMOUS("Famous numbers");

    private final String label;

    Theme(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }
}
