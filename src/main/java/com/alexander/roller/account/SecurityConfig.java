package com.alexander.roller.account;

import static org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher.pathPattern;

import java.util.UUID;

import javax.sql.DataSource;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.RememberMeAuthenticationProvider;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.LoginUrlAuthenticationEntryPoint;
import org.springframework.security.web.authentication.SavedRequestAwareAuthenticationSuccessHandler;
import org.springframework.security.web.authentication.rememberme.JdbcTokenRepositoryImpl;
import org.springframework.security.web.authentication.rememberme.PersistentTokenRepository;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.util.matcher.AnyRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;

/**
 * Who may see what. Every request passes through Spring Security's filter chain before it
 * reaches a controller; this class builds that chain.
 *
 * <ul>
 *   <li>Only the login and sign-up pages (and their stylesheet) are open to everyone. The
 *       game page, its scripts, the API and the PvP connection all need a logged-in player.</li>
 *   <li>A visitor who isn't logged in is sent to /login. The API and PvP answer 401
 *       ("log in first") instead, because a script can't follow a redirect to a page.</li>
 *   <li>Passwords are checked against BCrypt hashes in the player table.</li>
 *   <li>Forms that change something (login, sign-up, logout) must carry a CSRF token, so another
 *       website can't submit them from a visitor's browser. Spring Security checks this by
 *       default for every POST.</li>
 * </ul>
 */
@Configuration
@EnableWebSecurity
public class SecurityConfig {

    /** How long "Remember me" keeps a browser logged in. */
    static final int REMEMBER_ME_SECONDS = 30 * 24 * 60 * 60;   // 30 days
    /**
     * Ties remember-me logins to the checker that accepts them. A new random one each start
     * is fine: a remembered browser is checked against the persistent_logins table anyway.
     */
    private static final String REMEMBER_ME_KEY = UUID.randomUUID().toString();

    @Bean
    SecurityFilterChain filterChain(HttpSecurity http, PlayerDetailsService players,
                                    PersistentTokenRepository rememberMeTokens,
                                    SecurityContextRepository contextRepository,
                                    AuthenticationManager authenticationManager,
                                    TrustedBrowsers trustedBrowsers) {
        // After a right password: mark the browser as trusted for that account, then go on as
        // usual (back to the page first asked for, or the game).
        SavedRequestAwareAuthenticationSuccessHandler toGame = new SavedRequestAwareAuthenticationSuccessHandler();
        toGame.setDefaultTargetUrl("/");
        http
            // Our password checker (with the login pause), not one Spring would build by itself
            // from PlayerDetailsService: without this line the login form skips LoginAttempts.
            .authenticationManager(authenticationManager)
            .authorizeHttpRequests(rules -> rules
                .requestMatchers("/login", "/signup", "/auth.css", "/error").permitAll()
                .anyRequest().authenticated())
            .formLogin(form -> form
                .loginPage("/login")                 // our page, not Spring's built-in one
                // Which trusted browser a login comes from (LoginDetails), for LoginThrottle.
                .authenticationDetailsSource(LoginDetails.source(trustedBrowsers))
                // After logging in, back to the page they first asked for (so a PvP invite link,
                // /?room=CODE, still opens the room), or to the game.
                .successHandler((request, response, auth) -> {
                    trustedBrowsers.trust(request, response, auth.getName());
                    toGame.onAuthenticationSuccess(request, response, auth);
                })
                // Too soon after wrong passwords: ?wait=seconds; any other failure: ?error.
                .failureHandler((request, response, e) -> response.sendRedirect(request.getContextPath()
                        + (e instanceof LimitedAuthenticationManager.TooSoonException soon
                                ? "/login?wait=" + soon.waitSeconds() : "/login?error"))))
            .logout(logout -> logout
                .logoutUrl("/logout")                // a POST with the CSRF token
                .logoutSuccessUrl("/login?logout"))
            .rememberMe(remember -> remember
                .key(REMEMBER_ME_KEY)
                .tokenRepository(rememberMeTokens)   // the persistent_logins table
                .userDetailsService(players)
                .tokenValiditySeconds(REMEMBER_ME_SECONDS))
            .exceptionHandling(errors -> errors
                // Checked in order: the API and PvP get 401, everything else goes to the login page.
                .defaultAuthenticationEntryPointFor(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED),
                        new OrRequestMatcher(pathPattern("/api/**"), pathPattern("/pvp")))
                .defaultAuthenticationEntryPointFor(new LoginUrlAuthenticationEntryPoint("/login"),
                        AnyRequestMatcher.INSTANCE))
            .securityContext(context -> context.securityContextRepository(contextRepository));
        return http.build();
    }

    /** BCrypt: a slow, salted hash, so a leaked table doesn't give away passwords. */
    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    /**
     * Checks a username and password: loads the player, then compares the password with the
     * hash. LoginThrottle slows down a name after a few wrong passwords.
     */
    @Bean
    AuthenticationManager authenticationManager(PlayerDetailsService players, PasswordEncoder encoder,
                                                LoginThrottle throttle) {
        DaoAuthenticationProvider provider = new DaoAuthenticationProvider(players);
        provider.setPasswordEncoder(encoder);
        // The second provider accepts logins that "Remember me" has already checked.
        return new LimitedAuthenticationManager(
                new ProviderManager(provider, new RememberMeAuthenticationProvider(REMEMBER_ME_KEY)), throttle);
    }

    /** Keeps "Remember me" logins in the database, so they survive a server restart. */
    @Bean
    PersistentTokenRepository rememberMeTokens(DataSource dataSource) {
        JdbcTokenRepositoryImpl tokens = new JdbcTokenRepositoryImpl();
        tokens.setDataSource(dataSource);
        return tokens;
    }

    /** Where a login is kept between requests: in the player's HTTP session. */
    @Bean
    SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }
}
