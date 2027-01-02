package com.alexander.roller.rarity;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.junit.jupiter.api.Test;

/** Effect lengths: 4 s to 75.4 s by rarity, and the page's table agrees with the server's. */
class TierEffectTest {

    @Test
    void effectsRunFromFourToSixtySeconds() {
        assertEquals(4_000, Tier.NOTED.effectMillis());
        assertEquals(10_000, Tier.EXCEPTIONAL.effectMillis());
        assertEquals(20_000, Tier.ENCHANTED.effectMillis());
        assertEquals(69_000, Tier.MYTHIC.effectMillis());   // 15% past the curve: the top tiers gained a closing act
        assertEquals(64_600, Tier.IMMORTAL.effectMillis());
        assertEquals(77_600, Tier.TRANSCENDENT.effectMillis());   // the same curve, past Mythic
        assertEquals(86_800, Tier.INFINITE.effectMillis());
        assertEquals(97_200, Tier.ZENITH.effectMillis());
        assertEquals(29_000, Tier.ETHEREAL.effectMillis());   // 12.6 s of script, stretched by 15%
        assertEquals(37_400, Tier.BLIGHTED.effectMillis());
        assertEquals(5_400, Tier.BLAND.effectMillis());
        assertEquals(56_800, Tier.OBLIVION.effectMillis());   // from its real odds, 28 rolls: about 1 in 36 million
    }

    @Test
    void onlyCommonUncommonMehAndDullHaveNoEffect() {
        for (Tier t : Tier.values()) {
            boolean none = t == Tier.COMMON || t == Tier.UNCOMMON || t == Tier.MEH || t == Tier.DULL;
            assertEquals(none, t.effectMillis() == 0, t.label());
        }
    }

    @Test
    void eachRarerTierPlaysLonger() {
        long last = 0;
        for (Tier t : Tier.values()) {   // good tiers, Noted up to Infinite
            if (t.isBad() || t.effectMillis() == 0) continue;
            assertTrue(t.effectMillis() > last, t.label());
            last = t.effectMillis();
        }
        last = Long.MAX_VALUE;
        for (Tier t : Tier.values()) {   // bad tiers, Oblivion first, each shorter than the one before
            if (!t.isBad() || t.effectMillis() == 0) continue;
            assertTrue(t.effectMillis() < last, t.label());
            last = t.effectMillis();
        }
    }

    /** effects.js keeps its own copy (FX_MS, slowed by FX_NORMAL_SLOW for real rolls) so the page knows without asking; both must match. */
    @Test
    void pageTableMatchesTheServer() throws IOException {
        String js;
        try (InputStream in = getClass().getResourceAsStream("/static/effects.js")) {
            js = new String(in.readAllBytes(), StandardCharsets.UTF_8);
        }
        String table = js.substring(js.indexOf("const FX_MS = {"), js.indexOf("};", js.indexOf("const FX_MS = {")));
        Map<String, Long> page = new LinkedHashMap<>();
        Matcher m = Pattern.compile("(\\w+): (\\d+)").matcher(table);
        while (m.find()) page.put(m.group(1), Long.parseLong(m.group(2)));

        Matcher slow = Pattern.compile("const FX_NORMAL_SLOW = (\\d+);").matcher(js);
        assertTrue(slow.find(), "effects.js sets FX_NORMAL_SLOW");
        long fxSlow = Long.parseLong(slow.group(1));
        for (Tier t : Tier.values()) {
            assertEquals(t.effectMillis(), page.getOrDefault(t.label(), 0L) * fxSlow, t.label());
        }
        assertEquals(46, page.size());
    }
}
