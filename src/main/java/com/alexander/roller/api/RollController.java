package com.alexander.roller.api;

import java.util.Comparator;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.alexander.roller.rarity.Category;
import com.alexander.roller.rarity.RarityEngine;
import com.alexander.roller.rarity.RarityResult;
import com.alexander.roller.roll.Roll;
import com.alexander.roller.roll.RollService;

/**
 * The web API. {@code @RestController} means each method's return value is sent
 * back to the browser as JSON.
 */
@RestController
@RequestMapping("/api")
public class RollController {

    /** One category as the browser sees it. */
    public record CategoryView(String id, String name, String description, String theme, String example,
                               String tier, double oneIn, long count, double points) {}

    /**
     * What the browser receives for one roll. {@code oneIn} is how rare a roll this good
     * is (1 in this many rolls score at least as many points); {@code bottomOneIn} how rare
     * a roll this bad is (1 in this many score as few or fewer); {@code bad} whether the
     * tier is one of the bad tiers.
     */
    public record RollResponse(long hundredths, String display, String tier, boolean bad, double oneIn,
                               double bottomOneIn, double points,
                               double score, double totalScore, List<CategoryView> matches) {}

    private final RollService rollService;
    private final RarityEngine rarity;

    // Spring sees this constructor and passes in its shared services.
    public RollController(RollService rollService, RarityEngine rarity) {
        this.rollService = rollService;
        this.rarity = rarity;
    }

    /** What the browser receives when a request can't be answered, such as a mistyped number. */
    public record ErrorResponse(String error) {}

    /** GET /api/roll → a new roll plus every category it belongs to, rarest first. */
    @GetMapping("/roll")
    public RollResponse roll() {
        return describe(rollService.roll());
    }

    /**
     * GET /api/check?number=-845,845.92 → the same answer as a roll, for a number the player
     * typed. Nothing is random and nothing is saved: the server doesn't keep collections
     * (the browser does), so checking can never add to one.
     */
    @GetMapping("/check")
    public RollResponse check(@RequestParam String number) {
        return describe(Roll.parse(number));
    }

    /**
     * Turns a bad number into "400 Bad Request" with a message the page can show, instead of
     * Spring's default error page. It runs whenever a method in this class throws
     * IllegalArgumentException, which is what Roll.parse does.
     */
    @ExceptionHandler(IllegalArgumentException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public ErrorResponse badNumber(IllegalArgumentException e) {
        return new ErrorResponse(e.getMessage());
    }

    private RollResponse describe(Roll roll) {
        RarityResult result = rarity.evaluate(roll);
        List<CategoryView> matches = result.matches().stream().map(m -> view(m.category())).toList();
        return new RollResponse(roll.hundredths(), roll.display(), result.tier().label(), result.tier().isBad(),
                result.oneIn(), result.bottomOneIn(), result.points(), result.score(), result.totalScore(), matches);
    }

    /** GET /api/categories → every category with its exact odds, most common first. */
    @GetMapping("/categories")
    public List<CategoryView> categories() {
        return rarity.categories().stream()
                .map(this::view)
                .sorted(Comparator.comparingDouble(CategoryView::oneIn))
                .toList();
    }

    private CategoryView view(Category c) {
        var odds = rarity.odds();
        return new CategoryView(c.id(), c.name(), c.description(), c.theme().label(), c.example(),
                odds.tier(c).label(), odds.oneIn(c), odds.count(c), odds.points(c));
    }
}
