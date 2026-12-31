package com.alexander.roller.account;

import java.util.Locale;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.alexander.roller.account.RankingService.Board;
import com.alexander.roller.account.RankingService.Ranking;
import com.alexander.roller.account.RankingService.Window;

/** GET /api/leaderboard?board=rolls|collectors|rare&amp;window=all|week|today → the top 100 and your place. */
@RestController
public class RankingController {

    private final RankingService rankings;

    public RankingController(RankingService rankings) {
        this.rankings = rankings;
    }

    @GetMapping("/api/leaderboard")
    public Ranking<?> leaderboard(@RequestParam(defaultValue = "rolls") String board,
                                  @RequestParam(defaultValue = "all") String window, Authentication auth) {
        return rankings.ranking(parse(Board.class, board), parse(Window.class, window), auth.getName());
    }

    /** "rolls" → Board.ROLLS. An unknown name is a 400 Bad Request, not a server error. */
    private static <E extends Enum<E>> E parse(Class<E> type, String name) {
        try {
            return Enum.valueOf(type, name.toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Unknown " + type.getSimpleName().toLowerCase(Locale.ROOT) + ": " + name);
        }
    }
}
