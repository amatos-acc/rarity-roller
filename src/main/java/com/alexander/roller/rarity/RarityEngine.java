package com.alexander.roller.rarity;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.alexander.roller.roll.Roll;

/**
 * Checks a roll against every category and works out how rare it is: its matches,
 * its points, and its tier from where those points rank among all possible rolls.
 */
@Service
public class RarityEngine {

    private final List<Category> categories;
    private final Odds odds;
    private final Leaderboard leaderboard;

    @Autowired
    public RarityEngine(Odds odds, Leaderboard leaderboard) {
        this(Categories.ALL, odds, leaderboard);
    }

    RarityEngine(List<Category> categories, Odds odds, Leaderboard leaderboard) {
        this.categories = categories;
        this.odds = odds;
        this.leaderboard = leaderboard;
        NumberSets.warmUp(); // build the big prime table now, not on the first roll
    }

    public RarityResult evaluate(Roll roll) {
        RollFacts facts = RollFacts.of(roll);
        List<RarityResult.Match> matches = new ArrayList<>();
        for (Category c : categories) {
            if (c.matches(facts)) {
                matches.add(new RarityResult.Match(c, odds.oneIn(c), odds.tier(c), odds.pointsHundredths(c)));
            }
        }
        matches.sort(Comparator.comparingDouble(RarityResult.Match::oneIn).reversed());

        // Every roll is either positive, negative or exactly 0.00, and all three are
        // categories, so the list is never empty.
        RarityResult.Match best = matches.get(0);
        double total = 0;
        long points = 0; // in hundredths of a point
        for (RarityResult.Match m : matches) {
            total += Math.log10(m.oneIn());
            points += m.pointsHundredths();
        }
        return new RarityResult(List.copyOf(matches), best, points, leaderboard.tier(points),
                leaderboard.oneIn(points), leaderboard.bottomOneIn(points), Math.log10(best.oneIn()), total);
    }

    public List<Category> categories() {
        return categories;
    }

    public Odds odds() {
        return odds;
    }
}
