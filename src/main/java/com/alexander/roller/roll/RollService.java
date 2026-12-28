package com.alexander.roller.roll;

import java.security.SecureRandom;
import java.util.random.RandomGenerator;

import org.springframework.stereotype.Service;

/**
 * Produces random rolls. Rolling always happens on the server, so in PvP no player
 * can fake a lucky number from their browser.
 *
 * <p>{@code @Service} tells Spring to create one shared instance of this class and
 * hand it to anything that asks for it (this is called dependency injection).
 */
@Service
public class RollService {

    private final RandomGenerator random;

    public RollService() {
        this(new SecureRandom());
    }

    /** Lets tests pass in a predictable generator. */
    RollService(RandomGenerator random) {
        this.random = random;
    }

    /** A uniformly random roll: each of the 1,000,000,001 values is equally likely. */
    public Roll roll() {
        // nextLong(origin, bound) includes origin and excludes bound, hence MAX + 1.
        return new Roll(random.nextLong(Roll.MIN, Roll.MAX + 1));
    }
}
