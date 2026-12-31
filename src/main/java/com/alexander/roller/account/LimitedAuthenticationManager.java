package com.alexander.roller.account;

import java.time.Duration;

import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;

/**
 * Wraps the real password check with {@link LoginThrottle}: a try that comes too soon is refused
 * before its password is even looked at; a wrong password is counted; a right one clears the
 * count. Logins from a trusted browser use that browser's own count.
 * (This is the "decorator" pattern: same interface, extra behaviour around the original.)
 */
public class LimitedAuthenticationManager implements AuthenticationManager {

    /** Too soon after wrong passwords: try again in {@link #waitSeconds()}. */
    public static class TooSoonException extends AuthenticationException {
        private final long waitSeconds;
        public TooSoonException(Duration wait) {
            super("Too many wrong passwords");
            this.waitSeconds = Math.max(1, (wait.toMillis() + 999) / 1000);   // rounded up
        }
        public long waitSeconds() { return waitSeconds; }
    }

    private final AuthenticationManager passwords;
    private final LoginThrottle throttle;

    public LimitedAuthenticationManager(AuthenticationManager passwords, LoginThrottle throttle) {
        this.passwords = passwords;
        this.throttle = throttle;
    }

    @Override
    public Authentication authenticate(Authentication login) throws AuthenticationException {
        // Only typed passwords are limited; a remembered browser was checked another way.
        if (!(login instanceof UsernamePasswordAuthenticationToken)) return passwords.authenticate(login);
        String trusted = login.getDetails() instanceof LoginDetails d ? d.trustedBrowser() : null;
        String key = LoginThrottle.key(login.getName(), trusted);
        Duration wait = throttle.waitFor(key);
        if (!wait.isZero()) throw new TooSoonException(wait);
        try {
            Authentication ok = passwords.authenticate(login);
            throttle.succeeded(key);
            return ok;
        } catch (BadCredentialsException e) {
            throttle.failed(key);
            throw e;
        }
    }
}
