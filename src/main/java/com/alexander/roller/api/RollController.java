package com.alexander.roller.api;

import java.util.Arrays;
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
import com.alexander.roller.rarity.Explanation;
import com.alexander.roller.rarity.Leaderboard;
import com.alexander.roller.rarity.Points;
import com.alexander.roller.rarity.RarityEngine;
import com.alexander.roller.rarity.Tier;
import com.alexander.roller.roll.Roll;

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
                               double score, double totalScore, List<CategoryView> matches,
                               List<NearMissView> nearMisses, SuspenseView suspense) {}

    /**
     * The moment during the spin when something rare is decided, or null for none.
     *
     * @param category the category at stake
     * @param position which digit decides it (digits counted without sign, commas or point)
     * @param digit    the digit the category needs there (for a hit, the one that lands)
     * @param hit      whether that digit completes the category (true) or misses it (false)
     */
    public record SuspenseView(CategoryView category, int position, int digit, boolean hit) {}

    /**
     * A rare category the roll missed by one digit.
     *
     * @param category the category it missed
     * @param display  the number one digit away that would have matched, like "77,777.73"
     * @param position which digit differs (digits counted without sign, commas or point)
     * @param digit    what that digit would have had to be
     * @param tier     the roll tier that number would have had, scored with every category it matches
     * @param bad      whether that tier is one of the bad ones (Dull and below)
     * @param points   the points that number would have scored
     * @param oneIn    how rare that roll would have been: 1 in this many rolls score as much
     * @param bottomOneIn the same from the bottom, for a bad tier
     */
    public record NearMissView(CategoryView category, String display, int position, int digit,
                               String tier, boolean bad, double points, double oneIn, double bottomOneIn) {}

    /**
     * One tier for the Details tab, as both a category tier and a roll tier. A null number
     * means "no limit" or "none": Zenith has no top, Oblivion no roll target, and bad tiers
     * and roll-only tiers no categories.
     *
     * @param categoryTier     whether categories can get this tier (20 tiers; the rest are roll-only)
     * @param categoryMaxOneIn the largest "1 in X" a category of this tier can have
     * @param categories       how many categories are this tier
     * @param rollOneIn        the roll target: at most 1 roll in X reaches this tier (for a
     *                         bad tier, at most 1 in X scores this low or lower)
     * @param minPoints        the fewest points a roll needs for this tier
     * @param maxPoints        the most points a roll of this tier can have
     * @param rolls            how many of the 400,000,001 possible rolls land in this tier
     */
    public record TierView(String name, boolean bad, boolean categoryTier, Double categoryMaxOneIn, long categories,
                           Double rollOneIn, double minPoints, Double maxPoints, long rolls) {}

    private final RarityEngine rarity;
    private final Leaderboard leaderboard;
    private final RollViews views;

    // Spring sees this constructor and passes in its shared services.
    public RollController(RarityEngine rarity, Leaderboard leaderboard, RollViews views) {
        this.rarity = rarity;
        this.leaderboard = leaderboard;
        this.views = views;
    }

    /** What the browser receives when a request can't be answered, such as a mistyped number. */
    public record ErrorResponse(String error) {}

    // POST /api/roll lives in account.ProgressController: every roll is saved to the player.

    /**
     * GET /api/check?number=-845,845.92 → the same answer as a roll, for a number the player
     * typed. Nothing is random and nothing is saved, so checking can never add to a collection.
     */
    @GetMapping("/check")
    public RollResponse check(@RequestParam String number) {
        return views.describe(Roll.parse(number));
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

    /**
     * Why a number does or doesn't belong to one category, for the card's "Why?" and the Check
     * tab's "why not".
     *
     * @param display  the number as the card shows it
     * @param matches  whether it belongs (from the category's own rule)
     * @param steps    what to look at, in order
     * @param marked   which digits to highlight (positions in the digits, sign/commas/point left out)
     * @param other    digits to highlight in a second colour (the other side of a comparison)
     * @param rule     what the category needs, shown with ✓ or ✗
     * @param stepMarks the digits each step talks about (one list per step)
     * @param more     digits in colours three and up (more[0] is colour three)
     * @param need     what the rule needs, in a few words, or null
     * @param has      what this number has, in a few words, or null
     */
    public record ExplainResponse(String id, String name, String display, boolean matches, List<String> steps,
                                  List<Integer> marked, List<Integer> other, String rule, List<List<Integer>> stepMarks,
                                  List<List<Integer>> more, String need, String has) {}

    /** GET /api/explain?number=1,001.00&category=three-way-split → the steps, and ✓ or ✗. */
    @GetMapping("/explain")
    public ExplainResponse explain(@RequestParam String number, @RequestParam String category) {
        Roll roll = Roll.parse(number);
        Category c = rarity.category(category)
                .orElseThrow(() -> new IllegalArgumentException("There is no category called \"" + category + "\"."));
        Explanation why = rarity.explain(roll, c);
        return new ExplainResponse(c.id(), c.name(), roll.display(), why.matches(), why.steps(), why.marked(), why.other(), why.rule(),
                why.stepMarks(), why.more(), why.need(), why.has());
    }

    /** GET /api/categories → every category with its exact odds, most common first. */
    @GetMapping("/categories")
    public List<CategoryView> categories() {
        return rarity.categories().stream()
                .map(views::view)
                .sorted(Comparator.comparingDouble(CategoryView::oneIn))
                .toList();
    }

    /** GET /api/tiers → all 50 tiers, worst first, with their cutoffs and counts. */
    @GetMapping("/tiers")
    public List<TierView> tiers() {
        Tier[] all = Tier.values();
        return Arrays.stream(all).map(t -> {
            long categories = rarity.categories().stream().filter(c -> rarity.odds().tier(c) == t).count();
            boolean top = t.ordinal() == all.length - 1;
            // A tier ends one hundredth of a point below where the next one starts.
            Double maxPoints = top ? null : (leaderboard.minPoints(all[t.ordinal() + 1]) - 1) / (double) Points.SCALE;
            return new TierView(t.label(), t.isBad(), t.isCategoryTier(), t.isCategoryTier() ? finite(t.maxOneIn()) : null, categories,
                    finite(t.rollOneIn()), leaderboard.minPoints(t) / (double) Points.SCALE, maxPoints, leaderboard.rollsInTier(t));
        }).toList();
    }

    /** JSON has no "infinity", so an endless limit is sent as null. */
    private static Double finite(double x) {
        return Double.isInfinite(x) ? null : x;
    }
}
