package com.alexander.roller.account;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.alexander.roller.account.ProgressService.Progress;
import com.alexander.roller.api.RollController.RollResponse;
import com.alexander.roller.api.RollViews;
import com.alexander.roller.roll.RollService;

/**
 * Rolling and reading progress. Spring passes in {@link Authentication}, the logged-in player,
 * so a roll is always saved to whoever is logged in; the page can't choose.
 */
@RestController
@RequestMapping("/api")
public class ProgressController {

    private final RollService rollService;
    private final RollViews views;
    private final ProgressService progress;

    public ProgressController(RollService rollService, RollViews views, ProgressService progress) {
        this.rollService = rollService;
        this.views = views;
        this.progress = progress;
    }

    /**
     * POST /api/roll → a new roll plus every category it belongs to, rarest first. The server
     * saves it before answering. It is a POST, which needs the CSRF token, because it changes
     * something: another website can't roll for a visitor by loading this address.
     */
    @PostMapping("/roll")
    public RollResponse roll(Authentication auth) {
        RollResponse roll = views.describe(rollService.roll());
        progress.record(auth.getName(), roll, false);
        return roll;
    }

    /** GET /api/progress → the collection, history, records, Hall of Fame, rare numbers and totals. */
    @GetMapping("/progress")
    public Progress progress(Authentication auth) {
        return progress.progress(auth.getName());
    }
}
