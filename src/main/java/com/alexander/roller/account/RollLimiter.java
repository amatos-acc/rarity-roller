package com.alexander.roller.account;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

/**
 * At most one roll per second per player. A person never notices (pressing Roll, then Skip,
 * takes about that long), but a script can't flood the leaderboard with thousands of rolls a
 * minute. PvP needs no limit: a room only takes one roll per player per round.
 */
@Component
public class RollLimiter {

    public static final Duration GAP = Duration.ofSeconds(1);

    /** Rolling too soon. waitMillis says how long until the next roll is allowed. */
    public static class TooSoonException extends RuntimeException {
        private final long waitMillis;
        TooSoonException(long waitMillis) {
            super("One roll a second, please.");
            this.waitMillis = waitMillis;
        }
        public long waitMillis() { return waitMillis; }
    }

    private final Map<String, Instant> lastRoll = new ConcurrentHashMap<>();
    private final Clock clock;

    @Autowired
    public RollLimiter() {
        this(Clock.systemUTC());
    }

    RollLimiter(Clock clock) {
        this.clock = clock;
    }

    /**
     * Lets this player roll now, or throws {@link TooSoonException}. compute() checks and
     * updates the time in one step, so two requests at the same moment can't both get through.
     */
    public void allow(String username) {
        Instant now = clock.instant();
        long[] wait = {0};
        lastRoll.compute(Player.keyOf(username), (key, last) -> {
            if (last != null && now.isBefore(last.plus(GAP))) {
                wait[0] = Duration.between(now, last.plus(GAP)).toMillis();
                return last;                       // unchanged: the refused roll doesn't count
            }
            return now;
        });
        if (wait[0] > 0) throw new TooSoonException(wait[0]);
    }
}
