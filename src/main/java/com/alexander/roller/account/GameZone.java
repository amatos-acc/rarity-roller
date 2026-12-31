package com.alexander.roller.account;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * The leaderboard's time zone: where "today" starts at midnight and "this week" on Monday.
 * Set app.leaderboard.zone (like America/Chicago) to pin it; otherwise it follows the
 * computer the server runs on. Saving rolls and the leaderboard both use this, so a day
 * means the same thing to both.
 */
@Component
public class GameZone {

    private final ZoneId zone;

    @Autowired
    public GameZone(@Value("${app.leaderboard.zone:}") String zone) {
        this(zone.isBlank() ? ZoneId.systemDefault() : ZoneId.of(zone));
    }

    GameZone(ZoneId zone) {
        this.zone = zone;
    }

    public ZoneId zone() {
        return zone;
    }

    /** The date of a moment in this zone. */
    public LocalDate day(Instant at) {
        return at.atZone(zone).toLocalDate();
    }
}
