package com.alexander.roller.account;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDate;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.alexander.roller.rarity.Category;
import com.alexander.roller.rarity.Leaderboard;
import com.alexander.roller.rarity.RarityEngine;
import com.alexander.roller.rarity.RarityResult;
import com.alexander.roller.rarity.Tier;
import com.alexander.roller.roll.Roll;

/**
 * Keeps saved rolls scored by today's rules. Each roll keeps the points and tier it earned,
 * so the leaderboard can sort by them. When categories, their points or the tier cutoffs
 * change, those go stale; at startup this notices (the scoring fingerprint changed) and:
 * <ol>
 *   <li>scores every different number anyone has rolled again, and</li>
 *   <li>rebuilds every collection from the rolls, oldest first, so a new category counts the
 *       old rolls that match it, with the first one as its "first found".</li>
 * </ol>
 * An {@link ApplicationRunner} runs once the app has started, before it is used.
 */
@Component
public class Rescorer implements ApplicationRunner {

    static final String SETTING = "scoring";
    private static final Logger log = LoggerFactory.getLogger(Rescorer.class);

    private final RarityEngine rarity;
    private final Leaderboard leaderboard;
    private final AppSettingRepository settings;
    private final SavedRollRepository rolls;
    private final CollectedCategoryRepository collected;
    private final FoundCategoryDayRepository days;
    private final GameZone zone;
    private final PlayerRepository players;

    public Rescorer(RarityEngine rarity, Leaderboard leaderboard, AppSettingRepository settings,
                    SavedRollRepository rolls, CollectedCategoryRepository collected,
                    FoundCategoryDayRepository days, GameZone zone, PlayerRepository players) {
        this.rarity = rarity;
        this.leaderboard = leaderboard;
        this.settings = settings;
        this.rolls = rolls;
        this.collected = collected;
        this.days = days;
        this.zone = zone;
        this.players = players;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        String now = fingerprint();
        String saved = settings.findById(SETTING).map(AppSetting::getValue).orElse(null);
        if (now.equals(saved)) return;
        rescore();
        settings.save(new AppSetting(SETTING, now));
    }

    /**
     * A short summary of the scoring rules: every category with its points, every tier with
     * its cutoff, the range, and the leaderboard's time zone (it decides which day a roll
     * counts for). If any of them changes, so does this.
     */
    String fingerprint() {
        StringBuilder rules = new StringBuilder("range=").append(Roll.MAX).append('\n')
                .append("zone=").append(zone.zone().getId()).append('\n');
        for (Category c : rarity.categories()) {
            rules.append(c.id()).append('=').append(rarity.odds().points(c)).append('\n');
        }
        for (Tier t : Tier.values()) {
            rules.append(t.label()).append('=').append(leaderboard.minPoints(t)).append('\n');
        }
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(rules.toString().getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);   // every Java has SHA-256
        }
    }

    /** Scores every saved roll again and rebuilds every collection and the categories by day. */
    void rescore() {
        List<Long> numbers = rolls.distinctNumbers();
        for (long hundredths : numbers) {
            RarityResult result = rarity.evaluate(new Roll(hundredths));
            rolls.rescore(hundredths, result.pointsHundredths(), result.tier().label());
        }
        collected.deleteAllInBatch();
        days.deleteAllInBatch();
        for (Player player : players.findAll()) {
            Map<String, CollectedCategory> found = new LinkedHashMap<>();
            Map<String, FoundCategoryDay> byDay = new LinkedHashMap<>();   // "2026-12-31 sevens" → row
            for (SavedRoll r : rolls.findByPlayerOrderByRolledAtAscIdAsc(player)) {
                LocalDate day = zone.day(r.getRolledAt());
                for (var match : rarity.evaluate(new Roll(r.getHundredths())).matches()) {
                    String id = match.category().id();
                    // The collection only holds finds since their last collection reset.
                    if (r.getRolledAt().isAfter(player.collectionSince())) {
                        CollectedCategory c = found.get(id);
                        if (c != null) c.foundAgain();
                        else found.put(id, new CollectedCategory(player, id, r.getHundredths(), r.getRolledAt()));
                    }
                    byDay.putIfAbsent(day + " " + id, new FoundCategoryDay(player, day, id, r.getRolledAt()));
                }
            }
            collected.saveAll(found.values());
            days.saveAll(byDay.values());
        }
        if (!numbers.isEmpty()) log.info("Scoring rules changed: scored {} saved numbers again and rebuilt the collections.", numbers.size());
    }
}
