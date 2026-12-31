package com.alexander.roller.account;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestBuilders.formLogin;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.time.Instant;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;

import com.alexander.roller.account.ProgressService.Progress;
import com.alexander.roller.account.ProgressService.SavedRollView;
import com.alexander.roller.api.RollController.CategoryView;
import com.alexander.roller.api.RollController.RollResponse;
import com.alexander.roller.api.RollViews;
import com.alexander.roller.rarity.Tier;
import com.alexander.roller.roll.Roll;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Rolls saved on the server, and the progress worked out from them. */
@SpringBootTest
@AutoConfigureMockMvc
class ProgressTest {

    @Autowired MockMvc mvc;
    @Autowired JsonMapper json;
    @Autowired AccountService accounts;
    @Autowired ProgressService progress;
    @Autowired RollViews views;
    @Autowired Rescorer rescorer;
    @Autowired PlayerRepository players;
    @Autowired SavedRollRepository rolls;
    @Autowired CollectedCategoryRepository collected;
    @Autowired AppSettingRepository settings;
    @Autowired FoundCategoryDayRepository days;
    @Autowired GameZone zone;

    private static final String PASSWORD = "correct horse";

    private MockHttpSession logIn(String name) throws Exception {
        accounts.register(name, PASSWORD, PASSWORD);
        return (MockHttpSession) mvc.perform(formLogin().user(name).password(PASSWORD))
                .andReturn().getRequest().getSession(false);
    }

    private RollResponse roll(String number) {
        return views.describe(Roll.parse(number));
    }

    @Test
    void rollingNeedsTheCsrfTokenAndSavesTheRoll() throws Exception {
        MockHttpSession session = logIn("Roller1");
        mvc.perform(post("/api/roll").session(session)).andExpect(status().isForbidden());   // no token
        mvc.perform(get("/api/roll").session(session)).andExpect(status().isMethodNotAllowed());

        String body = mvc.perform(post("/api/roll").with(csrf()).session(session))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        JsonNode rolled = json.readTree(body);

        JsonNode saved = json.readTree(mvc.perform(get("/api/progress").session(session))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertEquals(1, saved.path("records").path("totals").path("rolls").asLong());
        assertEquals(rolled.path("display").asString(), saved.path("records").path("rolls").get(0).path("display").asString());
        assertFalse(saved.path("records").path("rolls").get(0).path("pvp").asBoolean());
        for (JsonNode match : rolled.path("matches")) {
            JsonNode found = saved.path("collection").path(match.path("id").asString());
            assertEquals(1, found.path("count").asLong());
            assertEquals(rolled.path("display").asString(), found.path("first").asString());
        }
    }

    @Test
    void progressIsWorkedOutFromEverySavedRoll() {
        accounts.register("Tally", PASSWORD, PASSWORD);
        List<String> numbers = List.of("-2,718,394.56", "420.00", "777,777.77", "-2,718,394.56", "69.00", "13.37");
        Map<String, RollResponse> scored = new LinkedHashMap<>();
        for (String n : numbers) {
            RollResponse r = roll(n);
            scored.put(r.display(), r);
            progress.record("tally", r, n.equals("69.00"));   // any case finds the account
        }
        Progress p = progress.progress("Tally");

        // Totals: every roll, its points and its tier.
        assertEquals(numbers.size(), p.records().totals().rolls());
        long points = numbers.stream().mapToLong(n -> Math.round(roll(n).points() * 100)).sum();
        assertEquals(points, p.records().totals().hundredths());
        assertEquals(2L, p.records().totals().tiers().get(roll("-2,718,394.56").tier()));

        // History: newest first, with categories and near misses as the page expects.
        List<String> history = p.records().rolls().stream().map(SavedRollView::display).toList();
        assertEquals(numbers.reversed().stream().map(n -> roll(n).display()).toList(), history);
        SavedRollView sevens = p.records().rolls().stream().filter(r -> r.display().equals("777,777.77")).findFirst().orElseThrow();
        assertEquals(roll("777,777.77").matches().stream().map(CategoryView::id).toList(), sevens.ids());
        assertEquals(roll("777,777.77").nearMisses().size(), sevens.near().size());

        // Records: best and worst by points.
        RollResponse best = scored.values().stream().max(Comparator.comparingDouble(RollResponse::points)).orElseThrow();
        RollResponse worst = scored.values().stream().min(Comparator.comparingDouble(RollResponse::points)).orElseThrow();
        assertEquals(best.display(), p.records().best().display());
        assertEquals(worst.display(), p.records().worst().display());

        // Hall of Fame: only Epic and up, best first.
        List<String> fame = scored.values().stream()
                .filter(r -> !r.bad() && tier(r).ordinal() >= Tier.EPIC.ordinal())
                .sorted(Comparator.comparingDouble(RollResponse::points).reversed())
                .map(RollResponse::display).toList();
        assertEquals(fame, p.records().fame().stream().map(SavedRollView::display).toList());
        assertTrue(fame.contains("420.00"));

        // Rare numbers: Relic and up, each once, marked PvP if it was found there.
        assertEquals(List.of("777,777.77", "69.00"), List.copyOf(p.rareNumbers().keySet()));
        assertTrue(p.rareNumbers().get("69.00").pvp());
        assertEquals("Exalted", p.rareNumbers().get("69.00").tier());

        // Collection: each category once, first number that found it, and how many rolls since.
        for (var e : p.collection().entrySet()) {
            long times = numbers.stream().filter(n -> roll(n).matches().stream().anyMatch(c -> c.id().equals(e.getKey()))).count();
            assertEquals(times, e.getValue().count(), e.getKey());
            String first = numbers.stream().filter(n -> roll(n).matches().stream().anyMatch(c -> c.id().equals(e.getKey())))
                    .findFirst().map(n -> roll(n).display()).orElseThrow();
            assertEquals(first, e.getValue().first(), e.getKey());
        }
        long distinct = numbers.stream().flatMap(n -> roll(n).matches().stream().map(CategoryView::id)).distinct().count();
        assertEquals(distinct, p.collection().size());

        // Today's categories, for the leaderboard: each once, however many rolls matched it.
        long today = days.foundFrom(zone.day(Instant.now())).stream().filter(f -> f.username().equals("Tally")).count();
        assertEquals(distinct, today);
    }

    @Test
    void theLeaderboardEndpointAnswersAndRefusesUnknownBoards() throws Exception {
        MockHttpSession session = logIn("Ranked1");
        mvc.perform(post("/api/roll").with(csrf()).session(session)).andExpect(status().isOk());
        mvc.perform(get("/api/leaderboard").param("board", "rolls").param("window", "today").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.board").value("rolls"))
                .andExpect(jsonPath("$.window").value("today"))
                .andExpect(jsonPath("$.you.username").value("Ranked1"));
        mvc.perform(get("/api/leaderboard").param("board", "collectors").session(session))
                .andExpect(status().isOk()).andExpect(jsonPath("$.you.found").isNumber());
        mvc.perform(get("/api/leaderboard").param("board", "nope").session(session)).andExpect(status().isBadRequest());
        mvc.perform(get("/api/leaderboard").param("window", "year").session(session)).andExpect(status().isBadRequest());
    }

    @Autowired RankingService rankings;

    /** Saving times are real; a short pause keeps "before" and "after" a reset apart. */
    private static void pause() throws InterruptedException {
        Thread.sleep(5);
    }

    @Test
    void resettingHistoryStartsItOverButTheLeaderboardKeepsTheRolls() throws Exception {
        accounts.register("Restart1", PASSWORD, PASSWORD);
        progress.record("Restart1", roll("777,777.77"), false);
        progress.record("Restart1", roll("-2,718,394.56"), false);
        pause();
        progress.resetHistory("Restart1");
        pause();
        progress.record("Restart1", roll("13.37"), false);

        Progress p = progress.progress("Restart1");
        assertEquals(1, p.records().totals().rolls());
        assertEquals(List.of("13.37"), p.records().rolls().stream().map(SavedRollView::display).toList());
        assertEquals("13.37", p.records().best().display());
        assertTrue(p.records().fame().stream().noneMatch(r -> r.display().equals("777,777.77")));
        assertTrue(p.collection().containsKey(roll("777,777.77").matches().get(0).id()), "the collection stays");
        assertTrue(p.rareNumbers().containsKey("777,777.77"), "rare numbers belong to the collection");

        @SuppressWarnings("unchecked")
        var best = (RankingService.Ranking<RankingService.RollEntry>) rankings.ranking(
                RankingService.Board.ROLLS, RankingService.Window.ALL, "Restart1");
        assertEquals("777,777.77", best.you().display(), "the leaderboard still has the old best roll");
    }

    @Test
    void resettingTheCollectionForgetsFindsButTheLeaderboardKeepsThem() throws Exception {
        accounts.register("Restart2", PASSWORD, PASSWORD);
        progress.record("Restart2", roll("777,777.77"), false);
        @SuppressWarnings("unchecked")
        var before = (RankingService.Ranking<RankingService.PlayerEntry>) rankings.ranking(
                RankingService.Board.COLLECTORS, RankingService.Window.ALL, "Restart2");
        pause();
        progress.resetCollection("Restart2");

        Progress empty = progress.progress("Restart2");
        assertTrue(empty.collection().isEmpty());
        assertTrue(empty.rareNumbers().isEmpty());
        assertEquals(1, empty.records().totals().rolls(), "the history stays");

        pause();
        progress.record("Restart2", roll("13.37"), false);
        Progress after = progress.progress("Restart2");
        assertEquals(roll("13.37").matches().size(), after.collection().size());
        assertEquals(1, after.collection().values().iterator().next().count(), "counts start over too");

        @SuppressWarnings("unchecked")
        var now = (RankingService.Ranking<RankingService.PlayerEntry>) rankings.ranking(
                RankingService.Board.COLLECTORS, RankingService.Window.ALL, "Restart2");
        assertTrue(now.you().found() >= before.you().found(), "Top collectors didn't lose anything");
    }

    @Test
    void theRescorerRespectsACollectionReset() throws Exception {
        accounts.register("Restart3", PASSWORD, PASSWORD);
        progress.record("Restart3", roll("777,777.77"), false);
        pause();
        progress.resetCollection("Restart3");
        pause();
        progress.record("Restart3", roll("13.37"), false);
        settings.save(new AppSetting(Rescorer.SETTING, "old rules"));
        rescorer.run(null);
        assertEquals(roll("13.37").matches().size(), progress.progress("Restart3").collection().size(),
                "rebuilt from the rolls after the reset only");
    }

    @Test
    void theResetEndpointsNeedTheCsrfToken() throws Exception {
        MockHttpSession session = logIn("Restart4");
        mvc.perform(post("/api/roll").with(csrf()).session(session)).andExpect(status().isOk());
        mvc.perform(post("/api/progress/reset-history").session(session)).andExpect(status().isForbidden());
        mvc.perform(post("/api/progress/reset-history").with(csrf()).session(session))
                .andExpect(status().isOk()).andExpect(jsonPath("$.records.totals.rolls").value(0));
        mvc.perform(post("/api/progress/reset-collection").with(csrf()).session(session))
                .andExpect(status().isOk()).andExpect(jsonPath("$.collection").isEmpty());
    }

    @Test
    void aNewPlayerHasEmptyProgress() {
        accounts.register("Fresh", PASSWORD, PASSWORD);
        Progress p = progress.progress("Fresh");
        assertEquals(0, p.records().totals().rolls());
        assertNull(p.records().best());
        assertTrue(p.records().rolls().isEmpty());
        assertTrue(p.collection().isEmpty());
        assertTrue(p.rareNumbers().isEmpty());
    }

    @Test
    void changedScoringRulesScoreOldRollsAgainAndRebuildCollections() {
        Player player = players.findByUsernameKey("rescored")
                .orElseGet(() -> accounts.register("Rescored", PASSWORD, PASSWORD));
        // A roll saved under old rules: wrong points and tier, and no collection at all.
        rolls.save(new SavedRoll(player, Roll.parse("777,777.77").hundredths(), 5, "Common", false, Instant.parse("2026-01-01T00:00:00Z")));
        settings.save(new AppSetting(Rescorer.SETTING, "old rules"));

        rescorer.run(null);

        RollResponse now = roll("777,777.77");
        Progress p = progress.progress("Rescored");
        assertEquals(Math.round(now.points() * 100), p.records().totals().hundredths());
        assertEquals(1L, p.records().totals().tiers().get(now.tier()));
        assertEquals(now.matches().size(), p.collection().size());
        assertEquals("2026-01-01", p.collection().get(now.matches().get(0).id()).date());
        assertEquals(rescorer.fingerprint(), settings.findById(Rescorer.SETTING).orElseThrow().getValue());
        // The categories by day are rebuilt too: all on 1 January (in the leaderboard's zone).
        long onThatDay = days.foundFrom(zone.day(Instant.parse("2026-01-01T00:00:00Z"))).stream()
                .filter(f -> f.username().equals("Rescored") && zone.day(f.firstAt()).equals(zone.day(Instant.parse("2026-01-01T00:00:00Z"))))
                .count();
        assertEquals(now.matches().size(), onThatDay);
    }

    private static Tier tier(RollResponse r) {
        for (Tier t : Tier.values()) if (t.label().equals(r.tier())) return t;
        throw new AssertionError(r.tier());
    }
}
