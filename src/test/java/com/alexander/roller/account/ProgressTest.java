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
        List<String> numbers = List.of("-1,718,394.56", "420.00", "777,777.77", "-1,718,394.56", "3.14", "13.37");
        Map<String, RollResponse> scored = new LinkedHashMap<>();
        for (String n : numbers) {
            RollResponse r = roll(n);
            scored.put(r.display(), r);
            progress.record("tally", r, n.equals("3.14"));   // any case finds the account
        }
        Progress p = progress.progress("Tally");

        // Totals: every roll, its points and its tier.
        assertEquals(numbers.size(), p.records().totals().rolls());
        long points = numbers.stream().mapToLong(n -> Math.round(roll(n).points() * 100)).sum();
        assertEquals(points, p.records().totals().hundredths());
        assertEquals(2L, p.records().totals().tiers().get(roll("-1,718,394.56").tier()));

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
        assertEquals(List.of("777,777.77", "3.14"), List.copyOf(p.rareNumbers().keySet()));
        assertTrue(p.rareNumbers().get("3.14").pvp());
        assertEquals("Immortal", p.rareNumbers().get("3.14").tier());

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
    }

    @Test
    void theLeaderboardIsGone() throws Exception {
        MockHttpSession session = logIn("Ranked1");
        mvc.perform(get("/api/leaderboard").param("board", "rolls").session(session)).andExpect(status().isNotFound());
    }

    /** Saving times are real; a short pause keeps "before" and "after" a reset apart. */
    private static void pause() throws InterruptedException {
        Thread.sleep(5);
    }

    @Test
    void resettingHistoryStartsItOverButKeepsTheRolls() throws Exception {
        accounts.register("Restart1", PASSWORD, PASSWORD);
        progress.record("Restart1", roll("777,777.77"), false);
        progress.record("Restart1", roll("-1,718,394.56"), false);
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
        assertEquals(3, rolls.countByPlayer(players.findByUsernameKey("restart1").orElseThrow()),
                "every roll is still saved");
    }

    @Test
    void resettingTheCollectionForgetsFindsButKeepsTheRolls() throws Exception {
        accounts.register("Restart2", PASSWORD, PASSWORD);
        progress.record("Restart2", roll("777,777.77"), false);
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
        assertEquals(2, rolls.countByPlayer(players.findByUsernameKey("restart2").orElseThrow()),
                "every roll is still saved");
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
        // Rolls saved before closest calls existed get their near misses filled in.
        SavedRoll saved = rolls.findByPlayerOrderByRolledAtAscIdAsc(player).get(0);
        assertEquals(now.nearMisses().size(), saved.getNearMisses());
        assertEquals(now.nearMisses().isEmpty() ? null : now.nearMisses().get(0).category().oneIn(), saved.getClosestOneIn());
    }

    @Test
    void theClosestCallIsTheRarestNearMissEver() {
        accounts.register("Closer", PASSWORD, PASSWORD);
        // 1,111,111.12 is one digit off 1,111,111.11 (Nine straight and other Mythic categories).
        List<String> numbers = List.of("77,017.73", "1,111,111.12", "420.00", "1,111,111.13");
        long nearMisses = 0;
        for (String n : numbers) {
            RollResponse r = roll(n);
            nearMisses += r.nearMisses().size();
            progress.record("Closer", r, false);
        }
        Progress p = progress.progress("Closer");
        // 1,111,111.13 misses the same categories, but a tie keeps the older roll.
        assertEquals("1,111,111.12", p.records().closest().display());
        assertEquals(nearMisses, p.records().totals().nearMisses());
        assertTrue(nearMisses > 0);

        // Each saved roll keeps its rarest near miss's odds, rarest first as the card lists them.
        for (SavedRoll saved : rolls.findByPlayerOrderByRolledAtAscIdAsc(players.findByUsernameKey("closer").orElseThrow())) {
            RollResponse r = views.describe(new Roll(saved.getHundredths()));
            assertEquals(r.nearMisses().size(), saved.getNearMisses());
            assertEquals(r.nearMisses().isEmpty() ? null : r.nearMisses().get(0).category().oneIn(), saved.getClosestOneIn());
        }
    }

    @Test
    void aNewPlayerHasNoClosestCall() {
        accounts.register("NoMisses", PASSWORD, PASSWORD);
        Progress p = progress.progress("NoMisses");
        assertNull(p.records().closest());
        assertEquals(0, p.records().totals().nearMisses());
    }

    private static Tier tier(RollResponse r) {
        for (Tier t : Tier.values()) if (t.label().equals(r.tier())) return t;
        throw new AssertionError(r.tier());
    }
}
