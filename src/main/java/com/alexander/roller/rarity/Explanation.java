package com.alexander.roller.rarity;

import java.util.List;

/**
 * Why a roll does (or doesn't) belong to one category, in steps a player can follow:
 * "1,001 = 7 × 11 × 13", "three different primes", then the verdict.
 *
 * @param matches whether the roll belongs. This always comes from the category's own rule,
 *                never from the steps, so the two can't disagree.
 * @param steps   what to look at, one line each, in order
 * @param marked  which digits to highlight on the number, as positions in the roll's
 *                digits (whole part then the two decimals, no sign, commas or point:
 *                1,234.56 → 1 2 3 4 5 6, so position 0 is the 1)
 * @param other   digits to highlight in a second colour, when the rule compares two parts
 *                (the first half in one colour, the second half in the other)
 * @param rule    what the category needs (its description), shown with ✓ or ✗
 * @param stepMarks the digits each step talks about, one list per step, so a player can
 *                point at a step and see just its digits light up
 * @param more    digits in colours three and up, for rules with more than two groups (the
 *                thousands, ones and cents groups; pairs; runs): more.get(0) is colour three
 * @param need    what the rule needs, in a few words ("8+ holes"), or null if it can't say
 * @param has     what this number has, in a few words ("10 holes"), or null
 */
public record Explanation(boolean matches, List<String> steps, List<Integer> marked, List<Integer> other, String rule,
                          List<List<Integer>> stepMarks, List<List<Integer>> more, String need, String has) {}
