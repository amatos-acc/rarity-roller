package com.alexander.roller.account;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Creates accounts: checks the sign-up form, hashes the password and saves the player. */
@Service
public class AccountService {

    public static final int NAME_MIN = 3, NAME_MAX = 20;
    public static final int PASSWORD_MIN = 8;
    /** BCrypt only reads the first 72 bytes of a password; longer ones are refused, not cut short. */
    public static final int PASSWORD_MAX_BYTES = 72;
    private static final Pattern NAME_CHARS = Pattern.compile("[A-Za-z0-9_-]+");
    /** Passwords too common to allow, from common-passwords.txt (lines starting with # are notes). */
    static final Set<String> COMMON = loadCommonPasswords();

    private static Set<String> loadCommonPasswords() {
        try (InputStream in = AccountService.class.getResourceAsStream("/common-passwords.txt")) {
            if (in == null) throw new IllegalStateException("common-passwords.txt is missing");
            return new String(in.readAllBytes(), StandardCharsets.UTF_8).lines()
                    .map(String::strip)
                    .filter(line -> !line.isEmpty() && !line.startsWith("#"))
                    .map(line -> line.toLowerCase(Locale.ROOT))
                    .collect(Collectors.toUnmodifiableSet());
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** A sign-up the form can't accept; the message is shown to the player as it is. */
    public static class SignupException extends RuntimeException {
        public SignupException(String message) { super(message); }
    }

    private final PlayerRepository players;
    private final PasswordEncoder encoder;
    private final Clock clock;

    /** With two constructors, @Autowired tells Spring which one to use; the other is for tests. */
    @Autowired
    public AccountService(PlayerRepository players, PasswordEncoder encoder) {
        this(players, encoder, Clock.systemUTC());
    }

    AccountService(PlayerRepository players, PasswordEncoder encoder, Clock clock) {
        this.players = players;
        this.encoder = encoder;
        this.clock = clock;
    }

    /**
     * Checks the sign-up form and creates the account.
     *
     * @throws SignupException with a message for the player if anything is wrong
     */
    @Transactional
    public Player register(String username, String password, String confirm) {
        String name = username == null ? "" : username.trim();
        if (name.length() < NAME_MIN || name.length() > NAME_MAX) {
            throw new SignupException("Usernames are " + NAME_MIN + " to " + NAME_MAX + " characters long.");
        }
        if (!NAME_CHARS.matcher(name).matches()) {
            throw new SignupException("Usernames use only letters, digits, _ and -.");
        }
        if (password == null || password.length() < PASSWORD_MIN) {
            throw new SignupException("Passwords need at least " + PASSWORD_MIN + " characters.");
        }
        if (password.getBytes(StandardCharsets.UTF_8).length > PASSWORD_MAX_BYTES) {
            throw new SignupException("That password is too long (" + PASSWORD_MAX_BYTES + " bytes at most).");
        }
        if (password.equalsIgnoreCase(name)) {
            throw new SignupException("Your password can't be your username.");
        }
        if (COMMON.contains(password.toLowerCase(Locale.ROOT))) {
            throw new SignupException("That password is one of the most common ones, so it's easy to guess. Pick another.");
        }
        if (!password.equals(confirm)) {
            throw new SignupException("The two passwords don't match.");
        }
        if (players.existsByUsernameKey(Player.keyOf(name))) {
            throw new SignupException("That username is taken.");
        }
        try {
            return players.saveAndFlush(new Player(name, encoder.encode(password), clock.instant()));
        } catch (DataIntegrityViolationException e) {
            // Two people signed up with the same name at the same moment; the unique column caught it.
            throw new SignupException("That username is taken.");
        }
    }
}
