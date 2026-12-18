package com.alexander.roller.rarity;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.alexander.roller.roll.Roll;

/** Checks a roll against every category and works out how rare it is. */
@Service
public class RarityEngine {

    private final List<Category> categories;
    private final Odds odds;
    private final Clock clock;

    @Autowired
    public RarityEngine(Odds odds, Clock clock) {
        this(Categories.ALL, odds, clock);
    }

    RarityEngine(List<Category> categories, Odds odds, Clock clock) {
        this.categories = categories;
        this.odds = odds;
        this.clock = clock;
        NumberSets.warmUp(); // build the big prime table now, not on the first roll
    }

    public RarityResult evaluate(Roll roll) {
        return evaluate(roll, LocalDateTime.now(clock));
    }

    /** Live categories (date, clock) are checked against the given moment. */
    public RarityResult evaluate(Roll roll, LocalDateTime time) {
        RollFacts facts = RollFacts.of(roll, time);
        List<RarityResult.Match> matches = new ArrayList<>();
        for (Category c : categories) {
            if (c.matches(facts)) {
                matches.add(new RarityResult.Match(c, odds.oneIn(c), odds.tier(c), odds.points(c)));
            }
        }
        matches.sort(Comparator.comparingDouble(RarityResult.Match::oneIn).reversed());

        // Every roll is either positive, negative or exactly 0.00, and all three are
        // categories, so the list is never empty.
        RarityResult.Match best = matches.get(0);
        double total = 0;
        long points = 0;
        for (RarityResult.Match m : matches) {
            total += Math.log10(m.oneIn());
            points += m.points();
        }
        return new RarityResult(List.copyOf(matches), best, Math.log10(best.oneIn()), total, points);
    }

    public List<Category> categories() {
        return categories;
    }

    public Odds odds() {
        return odds;
    }
}
