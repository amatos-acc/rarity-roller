package com.alexander.roller.api;

import java.util.List;

import org.springframework.stereotype.Component;

import com.alexander.roller.api.RollController.CategoryView;
import com.alexander.roller.api.RollController.NearMissView;
import com.alexander.roller.api.RollController.SuspenseView;
import com.alexander.roller.api.RollController.RollResponse;
import com.alexander.roller.rarity.Category;
import com.alexander.roller.rarity.NearMisses;
import com.alexander.roller.rarity.RarityEngine;
import com.alexander.roller.rarity.RarityResult;
import com.alexander.roller.roll.Roll;

/**
 * Turns rolls and categories into the shapes the browser receives. Solo play (RollController)
 * and PvP (the pvp package) both use it, so a roll looks the same wherever it was made.
 */
@Component
public class RollViews {

    /** How many near misses a card shows at most. */
    public static final int NEAR_MISSES = 3;

    private final RarityEngine rarity;
    private final NearMisses nearMisses;

    public RollViews(RarityEngine rarity, NearMisses nearMisses) {
        this.rarity = rarity;
        this.nearMisses = nearMisses;
    }

    /** A roll with its tier, points and every category it matches, rarest first. */
    public RollResponse describe(Roll roll) {
        RarityResult result = rarity.evaluate(roll);
        List<CategoryView> matches = result.matches().stream().map(m -> view(m.category())).toList();
        List<NearMisses.NearMiss> misses = nearMisses.find(roll, result, NEAR_MISSES);
        List<NearMissView> near = misses.stream()
                .map(this::view)
                .toList();
        SuspenseView suspense = nearMisses.suspense(roll, result, misses)
                .map(s -> new SuspenseView(view(s.category()), s.position(), s.digit(), s.hit()))
                .orElse(null);
        return new RollResponse(roll.hundredths(), roll.display(), result.tier().label(), result.tier().isBad(),
                result.oneIn(), result.bottomOneIn(), result.points(), result.score(), result.totalScore(), matches, near, suspense);
    }

    /** A near miss, with how the number one digit away would have scored as a whole roll. */
    private NearMissView view(NearMisses.NearMiss n) {
        RarityResult would = rarity.evaluate(n.roll());
        return new NearMissView(view(n.category()), n.roll().display(), n.position(), n.digit(),
                would.tier().label(), would.tier().isBad(), would.points(), would.oneIn(), would.bottomOneIn());
    }

    /** One category with its exact odds, tier and points. */
    public CategoryView view(Category c) {
        var odds = rarity.odds();
        return new CategoryView(c.id(), c.name(), c.description(), c.theme().label(), c.example(),
                odds.tier(c).label(), odds.oneIn(c), odds.count(c), odds.points(c));
    }
}
