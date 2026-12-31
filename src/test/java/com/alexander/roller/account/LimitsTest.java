package com.alexander.roller.account;

import static org.junit.jupiter.api.Assertions.*;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.stream.IntStream;

import org.junit.jupiter.api.Test;

/** The roll limit, the login slow-down and trusted browsers, on a clock the test moves by hand. */
class LimitsTest {

    /** A clock that only moves when told to. */
    static class HandClock extends Clock {
        Instant now = Instant.parse("2026-12-31T12:00:00Z");
        void move(Duration d) { now = now.plus(d); }
        @Override public Instant instant() { return now; }
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return this; }
    }

    private final HandClock clock = new HandClock();

    @Test
    void oneRollASecondPerPlayer() {
        RollLimiter limiter = new RollLimiter(clock);
        limiter.allow("Alex");
        clock.move(Duration.ofMillis(400));
        RollLimiter.TooSoonException e = assertThrows(RollLimiter.TooSoonException.class, () -> limiter.allow("alex"));
        assertEquals(600, e.waitMillis(), "any case is the same player");
        limiter.allow("Sam");                                   // others aren't held up

        clock.move(Duration.ofMillis(300));
        assertThrows(RollLimiter.TooSoonException.class, () -> limiter.allow("Alex"),
                "a refused roll doesn't restart the second");
        clock.move(Duration.ofMillis(300));                     // exactly a second after the first
        limiter.allow("Alex");
    }

    @Test
    void wrongPasswordsCostMoreAndMoreWaitingUpTo30Seconds() {
        assertEquals(List.of(0L, 0L, 1L, 2L, 4L, 8L, 16L, 30L, 30L),
                IntStream.rangeClosed(1, 9).mapToObj(n -> LoginThrottle.waitAfter(n).toSeconds()).toList());
    }

    @Test
    void aTryTooSoonMustWaitButNobodyIsShutOut() {
        LoginThrottle throttle = new LoginThrottle(clock);
        String alex = LoginThrottle.key("Alex", null);
        throttle.failed(alex);
        throttle.failed(alex);
        assertEquals(Duration.ZERO, throttle.waitFor(alex), "two typos are free");
        throttle.failed(alex);
        assertEquals(Duration.ofSeconds(1), throttle.waitFor(LoginThrottle.key("ALEX", null)), "any case");
        clock.move(Duration.ofSeconds(1));
        assertEquals(Duration.ZERO, throttle.waitFor(alex), "after the wait, another try");
        for (int i = 0; i < 20; i++) throttle.failed(alex);
        assertEquals(LoginThrottle.MAX_WAIT, throttle.waitFor(alex), "never more than 30 seconds");
    }

    @Test
    void aTrustedBrowserHasItsOwnCount() {
        LoginThrottle throttle = new LoginThrottle(clock);
        for (int i = 0; i < 10; i++) throttle.failed(LoginThrottle.key("Alex", null));   // someone guessing
        assertEquals(Duration.ZERO, throttle.waitFor(LoginThrottle.key("Alex", "my-laptop")));
        assertNotEquals(Duration.ZERO, throttle.waitFor(LoginThrottle.key("Alex", null)));
    }

    @Test
    void aRightPasswordOrFifteenQuietMinutesClearTheCount() {
        LoginThrottle throttle = new LoginThrottle(clock);
        String kim = LoginThrottle.key("Kim", null);
        for (int i = 0; i < 5; i++) throttle.failed(kim);
        throttle.succeeded(kim);
        assertEquals(Duration.ZERO, throttle.waitFor(kim));
        throttle.failed(kim);
        throttle.failed(kim);
        clock.move(LoginThrottle.FORGET_AFTER);
        throttle.failed(kim);
        assertEquals(Duration.ZERO, throttle.waitFor(kim), "the two old failures were forgotten: this is the first");
    }

    @Test
    void trustedBrowserCookiesCantBeFaked() {
        TrustedBrowsers browsers = new TrustedBrowsers("a secret of thirty-two bytes!!!!".getBytes(), clock);
        String cookie = browsers.issue("Alex");
        assertTrue(browsers.check("alex", cookie).isPresent(), "any case is the same account");
        assertTrue(browsers.check("Sam", cookie).isEmpty(), "another account's cookie");
        assertTrue(browsers.check("Alex", cookie.substring(0, cookie.length() - 2) + "xx").isEmpty(), "a changed signature");
        String[] parts = cookie.split("\\.");
        assertTrue(browsers.check("Alex", (Long.parseLong(parts[0]) + 1) + "." + parts[1]).isEmpty(), "a changed date");
        assertTrue(browsers.check("Alex", "nonsense").isEmpty());
        assertTrue(browsers.check("Alex", (String) null).isEmpty());
        TrustedBrowsers otherServer = new TrustedBrowsers("a different secret of 32 bytes!!".getBytes(), clock);
        assertTrue(otherServer.check("Alex", cookie).isEmpty(), "made with another secret");

        clock.move(TrustedBrowsers.LASTS.plusSeconds(1));
        assertTrue(browsers.check("Alex", cookie).isEmpty(), "older than a year");
    }
}
