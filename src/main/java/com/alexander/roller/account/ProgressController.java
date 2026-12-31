package com.alexander.roller.account;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.ExceptionHandler;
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
    private final RollLimiter limiter;

    public ProgressController(RollService rollService, RollViews views, ProgressService progress, RollLimiter limiter) {
        this.rollService = rollService;
        this.views = views;
        this.progress = progress;
        this.limiter = limiter;
    }

    /** Too soon to roll again: what the page receives, with how long to wait. */
    public record TooSoon(String error, long waitMillis) {}

    /**
     * POST /api/roll → a new roll plus every category it belongs to, rarest first. The server
     * saves it before answering. It is a POST, which needs the CSRF token, because it changes
     * something: another website can't roll for a visitor by loading this address.
     */
    @PostMapping("/roll")
    public RollResponse roll(Authentication auth) {
        limiter.allow(auth.getName());   // at most one roll a second
        RollResponse roll = views.describe(rollService.roll());
        progress.record(auth.getName(), roll, false);
        return roll;
    }

    /**
     * 429 Too Many Requests, with a Retry-After header (whole seconds, as HTTP wants) and the
     * exact wait in the body, so the page can wait and roll by itself.
     */
    @ExceptionHandler(RollLimiter.TooSoonException.class)
    public ResponseEntity<TooSoon> tooSoon(RollLimiter.TooSoonException e) {
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .header(HttpHeaders.RETRY_AFTER, String.valueOf((e.waitMillis() + 999) / 1000))
                .body(new TooSoon(e.getMessage(), e.waitMillis()));
    }

    /** POST /api/progress/reset-history → history, records, Hall of Fame and totals start over. */
    @PostMapping("/progress/reset-history")
    public Progress resetHistory(Authentication auth) {
        progress.resetHistory(auth.getName());
        return progress.progress(auth.getName());
    }

    /** POST /api/progress/reset-collection → found categories and rare numbers start over. */
    @PostMapping("/progress/reset-collection")
    public Progress resetCollection(Authentication auth) {
        progress.resetCollection(auth.getName());
        return progress.progress(auth.getName());
    }

    /** GET /api/progress → the collection, history, records, Hall of Fame, rare numbers and totals. */
    @GetMapping("/progress")
    public Progress progress(Authentication auth) {
        return progress.progress(auth.getName());
    }
}
