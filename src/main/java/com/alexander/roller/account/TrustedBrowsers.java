package com.alexander.roller.account;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Optional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Browsers a player has logged in from before. After a right password, the browser gets a
 * cookie for that account: when it was given, and a signature (an HMAC) made with a secret only
 * the server knows. Nobody can make one without the secret, so a trusted browser really is one
 * the player used. Logins from it have their own wrong-password count (LoginThrottle), so
 * someone else typing wrong passwords for your name never slows you down there.
 *
 * <p>One cookie per account ("rrd_" + the lower-case name), kept for a year, also after logging
 * out: being logged out doesn't make the browser a stranger. The secret lives in app_setting,
 * so cookies stay valid when the server restarts.
 */
@Component
public class TrustedBrowsers {

    static final String SECRET_SETTING = "device-secret";
    public static final Duration LASTS = Duration.ofDays(365);
    private static final String PREFIX = "rrd_";

    private final byte[] secret;
    private final Clock clock;

    @Autowired
    public TrustedBrowsers(AppSettingRepository settings) {
        this(loadSecret(settings), Clock.systemUTC());
    }

    TrustedBrowsers(byte[] secret, Clock clock) {
        this.secret = secret;
        this.clock = clock;
    }

    /** The server's secret, made once (32 random bytes) and kept in the database. */
    private static byte[] loadSecret(AppSettingRepository settings) {
        String saved = settings.findById(SECRET_SETTING).map(AppSetting::getValue).orElseGet(() -> {
            byte[] fresh = new byte[32];
            new SecureRandom().nextBytes(fresh);
            String encoded = Base64.getEncoder().encodeToString(fresh);
            settings.save(new AppSetting(SECRET_SETTING, encoded));
            return encoded;
        });
        return Base64.getDecoder().decode(saved);
    }

    static String cookieName(String username) {
        return PREFIX + Player.keyOf(username);
    }

    /** A new cookie value for this account: "issued.signature". */
    String issue(String username) {
        long issued = clock.millis();
        return issued + "." + sign(Player.keyOf(username), issued);
    }

    /**
     * Which trusted browser this is, for this account: its signature, or empty if the value is
     * missing, made up, for another account or older than a year.
     */
    Optional<String> check(String username, String value) {
        if (value == null) return Optional.empty();
        int dot = value.indexOf('.');
        if (dot < 1) return Optional.empty();
        long issued;
        try {
            issued = Long.parseLong(value.substring(0, dot));
        } catch (NumberFormatException e) {
            return Optional.empty();
        }
        if (Instant.ofEpochMilli(issued).plus(LASTS).isBefore(clock.instant())) return Optional.empty();
        String signature = value.substring(dot + 1);
        String expected = sign(Player.keyOf(username), issued);
        // MessageDigest.isEqual takes the same time however many characters match, so the answer
        // can't be found one character at a time by timing the server.
        boolean ok = MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), signature.getBytes(StandardCharsets.UTF_8));
        return ok ? Optional.of(signature) : Optional.empty();
    }

    /** The trusted browser this request comes from, for this account, if it is one. */
    public Optional<String> check(HttpServletRequest request, String username) {
        if (username == null || username.isBlank() || request.getCookies() == null) return Optional.empty();
        String name = cookieName(username);
        for (Cookie c : request.getCookies()) {
            if (c.getName().equals(name)) return check(username, c.getValue());
        }
        return Optional.empty();
    }

    /** Marks this browser as trusted for this account (after a right password). */
    public void trust(HttpServletRequest request, HttpServletResponse response, String username) {
        ResponseCookie cookie = ResponseCookie.from(cookieName(username), issue(username))
                .httpOnly(true)              // page scripts can't read it
                .secure(request.isSecure())  // only over HTTPS when the site uses HTTPS
                .sameSite("Lax")             // not sent along when another site posts to us
                .path("/")
                .maxAge(LASTS)
                .build();
        response.addHeader("Set-Cookie", cookie.toString());
    }

    private String sign(String key, long issued) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret, "HmacSHA256"));
            byte[] signature = mac.doFinal((key + "|" + issued).getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(signature);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);   // every Java has HmacSHA256
        }
    }
}
