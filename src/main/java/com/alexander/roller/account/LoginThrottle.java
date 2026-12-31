package com.alexander.roller.account;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

/**
 * Slows down password guessing instead of locking anyone out. Each name has a count of wrong
 * passwords in a row. The first {@link #FREE_FAILURES} cost nothing; after that the next try
 * must wait 1 second, then 2, 4, 8, 16, and at most {@link #MAX_WAIT}. A try that comes too soon
 * is refused without checking the password. At 30 seconds a guess, guessing takes forever,
 * yet the real player is only ever made to wait, never shut out.
 *
 * <p>Trusted browsers (TrustedBrowsers) have their own count, so another person's wrong guesses
 * for your name don't slow down the browsers you use. A right password clears the count it
 * used; 15 minutes without a wrong one clears it too. Kept in memory.
 */
@Component
public class LoginThrottle {

    public static final int FREE_FAILURES = 2;
    public static final Duration MAX_WAIT = Duration.ofSeconds(30);
    public static final Duration FORGET_AFTER = Duration.ofMinutes(15);
    private static final int TIDY_AT = 10_000;

    /** Wrong passwords in a row, and when the next try is allowed. */
    private record Record(int failures, Instant lastFailure, Instant nextTry) {}

    private final Map<String, Record> records = new ConcurrentHashMap<>();
    private final Clock clock;

    @Autowired
    public LoginThrottle() {
        this(Clock.systemUTC());
    }

    LoginThrottle(Clock clock) {
        this.clock = clock;
    }

    /** Whose count a login uses: the name, plus which trusted browser it comes from, if any. */
    static String key(String username, String trustedBrowser) {
        return Player.keyOf(username) + (trustedBrowser == null ? "" : "|" + trustedBrowser);
    }

    /** How long this count must still wait before its next try; zero if it may try now. */
    public Duration waitFor(String key) {
        Record r = records.get(key);
        Instant now = clock.instant();
        if (r == null || !now.isBefore(r.nextTry())) return Duration.ZERO;
        return Duration.between(now, r.nextTry());
    }

    /** The wait after this many wrong passwords in a row: 0, 0, 1 s, 2 s, 4 s ... 30 s. */
    static Duration waitAfter(int failures) {
        if (failures <= FREE_FAILURES) return Duration.ZERO;
        int doublings = Math.min(failures - FREE_FAILURES - 1, 10);   // 2^10 s is far past the cap
        Duration wait = Duration.ofSeconds(1L << doublings);
        return wait.compareTo(MAX_WAIT) > 0 ? MAX_WAIT : wait;
    }

    public void failed(String key) {
        Instant now = clock.instant();
        if (records.size() > TIDY_AT) records.entrySet().removeIf(e -> stale(e.getValue(), now));
        records.compute(key, (k, r) -> {
            int failures = (r == null || stale(r, now) ? 0 : r.failures()) + 1;
            return new Record(failures, now, now.plus(waitAfter(failures)));
        });
    }

    public void succeeded(String key) {
        records.remove(key);
    }

    private static boolean stale(Record r, Instant now) {
        return !now.isBefore(r.lastFailure().plus(FORGET_AFTER));
    }
}
