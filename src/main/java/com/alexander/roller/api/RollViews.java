package com.alexander.roller.api;

import java.util.List;

import org.springframework.stereotype.Component;

import com.alexander.roller.api.RollController.CategoryView;
import com.alexander.roller.api.RollController.RollResponse;
import com.alexander.roller.rarity.Category;
import com.alexander.roller.rarity.RarityEngine;
import com.alexander.roller.rarity.RarityResult;
import com.alexander.roller.roll.Roll;

/**
 * Turns rolls and categories into the shapes the browser receives. Solo play (RollController)
 * and PvP (the pvp package) both use it, so a roll looks the same wherever it was made.
 */
@Component
public class RollViews {

    private final RarityEngine rarity;

    public RollViews(RarityEngine rarity) {
        this.rarity = rarity;
    }

    /** A roll with its tier, points and every category it matches, rarest first. */
    public RollResponse describe(Roll roll) {
        RarityResult result = rarity.evaluate(roll);
        List<CategoryView> matches = result.matches().stream().map(m -> view(m.category())).toList();
        return new RollResponse(roll.hundredths(), roll.display(), result.tier().label(), result.tier().isBad(),
                result.oneIn(), result.bottomOneIn(), result.points(), result.score(), result.totalScore(), matches);
    }

    /** One category with its exact odds, tier and points. */
    public CategoryView view(Category c) {
        var odds = rarity.odds();
        return new CategoryView(c.id(), c.name(), c.description(), c.theme().label(), c.example(),
                odds.tier(c).label(), odds.oneIn(c), odds.count(c), odds.points(c));
    }
}
