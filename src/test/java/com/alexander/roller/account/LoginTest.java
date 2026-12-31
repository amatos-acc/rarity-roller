package com.alexander.roller.account;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestBuilders.formLogin;
import static org.springframework.security.test.web.servlet.response.SecurityMockMvcResultMatchers.authenticated;
import static org.springframework.security.test.web.servlet.response.SecurityMockMvcResultMatchers.unauthenticated;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import com.alexander.roller.account.AccountService.SignupException;

import jakarta.servlet.http.Cookie;

/**
 * The whole app with its security switched on. MockMvc sends pretend HTTP requests through the
 * real filter chain and controllers without opening a port. The test database lives as long as
 * the test run, so every test uses its own usernames.
 */
@SpringBootTest
@AutoConfigureMockMvc
class LoginTest {

    @Autowired MockMvc mvc;
    @Autowired AccountService accounts;
    @Autowired PlayerRepository players;
    @Autowired PasswordEncoder encoder;
    @Autowired SavedRollRepository rolls;

    private static final String PASSWORD = "correct horse";

    // ---------- Locked doors ----------

    @Test
    void theGamePageSendsVisitorsToTheLoginPage() throws Exception {
        mvc.perform(get("/")).andExpect(status().is3xxRedirection()).andExpect(redirectedUrl("/login"));
        mvc.perform(get("/effects.js")).andExpect(redirectedUrl("/login"));
    }

    @Test
    void theApiAndPvpAnswer401InsteadOfRedirecting() throws Exception {
        mvc.perform(post("/api/roll").with(csrf())).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/me")).andExpect(status().isUnauthorized());
        mvc.perform(get("/pvp")).andExpect(status().isUnauthorized());
    }

    @Test
    void theLoginAndSignupPagesAreOpenToEveryone() throws Exception {
        mvc.perform(get("/login")).andExpect(status().isOk())
                .andExpect(content().string(containsString("Log in")))
                .andExpect(content().string(containsString("name=\"_csrf\"")));   // Thymeleaf added the token
        mvc.perform(get("/signup")).andExpect(status().isOk());
        mvc.perform(get("/auth.css")).andExpect(status().isOk());
    }

    @Test
    @WithMockUser("Already")
    void someoneLoggedInSkipsTheLoginPage() throws Exception {
        mvc.perform(get("/login")).andExpect(redirectedUrl("/"));
        mvc.perform(get("/signup")).andExpect(redirectedUrl("/"));
    }

    // ---------- Signing up ----------

    @Test
    void signingUpCreatesTheAccountAndLogsIn() throws Exception {
        MvcResult result = mvc.perform(post("/signup").with(csrf())
                        .param("username", " Newcomer ").param("password", PASSWORD).param("confirm", PASSWORD))
                .andExpect(redirectedUrl("/"))
                .andExpect(authenticated().withUsername("Newcomer"))
                .andReturn();
        MockHttpSession session = (MockHttpSession) result.getRequest().getSession(false);

        // The same session now opens the game and the API.
        mvc.perform(post("/api/roll").with(csrf()).session(session)).andExpect(status().isOk());
        mvc.perform(get("/api/me").session(session)).andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("Newcomer"))
                .andExpect(jsonPath("$.csrf.parameterName").value("_csrf"));

        Player saved = players.findByUsernameKey("newcomer").orElseThrow();
        assertNotEquals(PASSWORD, saved.getPasswordHash());           // never stored as text
        assertTrue(saved.getPasswordHash().startsWith("$2"));         // a BCrypt hash
        assertTrue(encoder.matches(PASSWORD, saved.getPasswordHash()));
    }

    @Test
    void aSignupFormFromAnotherSiteIsRefused() throws Exception {
        // No CSRF token: what a form on someone else's website would send.
        mvc.perform(post("/signup").param("username", "Forged").param("password", PASSWORD).param("confirm", PASSWORD))
                .andExpect(status().isForbidden());
        assertFalse(players.existsByUsernameKey("forged"));
    }

    @Test
    void aBadSignupShowsWhyAndKeepsTheName() throws Exception {
        mvc.perform(post("/signup").with(csrf())
                        .param("username", "Shorty").param("password", "abc").param("confirm", "abc"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("Passwords need at least 8 characters.")))
                .andExpect(content().string(containsString("value=\"Shorty\"")))
                .andExpect(content().string(not(containsString("abc"))))
                .andExpect(unauthenticated());
        assertFalse(players.existsByUsernameKey("shorty"));
    }

    @Test
    void theSignupRules() {
        assertSignupFails("ab", PASSWORD, PASSWORD, "3 to 20");
        assertSignupFails("a".repeat(21), PASSWORD, PASSWORD, "3 to 20");
        assertSignupFails("no spaces", PASSWORD, PASSWORD, "letters, digits");
        assertSignupFails("<script>", PASSWORD, PASSWORD, "letters, digits");
        assertSignupFails("Rules1", "short", "short", "at least 8");
        assertSignupFails("Rules1", "x".repeat(73), "x".repeat(73), "too long");
        assertSignupFails("Rules1", "é".repeat(37), "é".repeat(37), "too long");   // 74 bytes in UTF-8
        assertSignupFails("Rules1", PASSWORD, PASSWORD + "!", "don't match");

        accounts.register("Taken_Name", PASSWORD, PASSWORD);
        assertSignupFails("taken_name", PASSWORD, PASSWORD, "taken");   // the same name in another case
        assertEquals("Ok-Name_9", accounts.register("Ok-Name_9", "x".repeat(72), "x".repeat(72)).getUsername());
    }

    private void assertSignupFails(String name, String password, String confirm, String why) {
        SignupException e = assertThrows(SignupException.class, () -> accounts.register(name, password, confirm));
        assertTrue(e.getMessage().contains(why), e.getMessage());
    }

    @Test
    void commonPasswordsAndTheUsernameAreRefused() {
        assertSignupFails("Common1", "password123", "password123", "most common");
        assertSignupFails("Common1", "QWERTYUIOP", "QWERTYUIOP", "most common");   // any case
        assertSignupFails("Common1", "12345678", "12345678", "most common");
        assertSignupFails("SameAsName", "sameasname", "sameasname", "can't be your username");
        assertTrue(AccountService.COMMON.size() > 50);
    }

    /** Wrong passwords from a browser that isn't trusted, until the next try must wait. */
    private void guessUntilSlowedDown(String name) throws Exception {
        for (int i = 0; i <= LoginThrottle.FREE_FAILURES; i++) {
            mvc.perform(formLogin().user(name).password("guess " + i)).andExpect(redirectedUrl("/login?error"));
        }
    }

    @Test
    void wrongPasswordsSlowANameDownInsteadOfLockingIt() throws Exception {
        accounts.register("Guessed", PASSWORD, PASSWORD);
        guessUntilSlowedDown("Guessed");
        mvc.perform(formLogin().user("guessed").password(PASSWORD))   // even the right one must wait
                .andExpect(redirectedUrl("/login?wait=1")).andExpect(unauthenticated());
        mvc.perform(get("/login").param("wait", "1"))
                .andExpect(content().string(containsString("Too many wrong passwords")))
                .andExpect(content().string(containsString("Wait <span>1</span> seconds")));

        accounts.register("NotGuessed", PASSWORD, PASSWORD);           // other names are fine
        mvc.perform(formLogin().user("NotGuessed").password(PASSWORD)).andExpect(authenticated());
    }

    @Test
    void aBrowserYouLoggedInFromBeforeIsNeverSlowedDownBySomeoneElse() throws Exception {
        accounts.register("Owner", PASSWORD, PASSWORD);
        // You log in once: the browser gets its trusted cookie.
        Cookie trusted = mvc.perform(formLogin().user("Owner").password(PASSWORD))
                .andExpect(cookie().exists("rrd_owner"))
                .andExpect(cookie().httpOnly("rrd_owner", true))
                .andReturn().getResponse().getCookie("rrd_owner");

        guessUntilSlowedDown("Owner");                                  // someone else, no cookie

        mvc.perform(post("/login").with(csrf()).param("username", "Owner").param("password", PASSWORD).cookie(trusted))
                .andExpect(redirectedUrl("/")).andExpect(authenticated().withUsername("Owner"));
        // A made-up cookie doesn't count as trusted.
        mvc.perform(post("/login").with(csrf()).param("username", "Owner").param("password", PASSWORD)
                        .cookie(new Cookie("rrd_owner", "123.fake")))
                .andExpect(result -> assertTrue(result.getResponse().getRedirectedUrl().startsWith("/login?wait="),
                        "treated like any other browser: it has to wait"));
    }

    @Test
    void signingUpTrustsTheBrowserToo() throws Exception {
        mvc.perform(post("/signup").with(csrf())
                        .param("username", "Signer2").param("password", PASSWORD).param("confirm", PASSWORD))
                .andExpect(cookie().exists("rrd_signer2"));
    }

    @Test
    void rollingFasterThanOnceASecondIsRefusedWithHowLongToWait() throws Exception {
        accounts.register("Speedy", PASSWORD, PASSWORD);
        MockHttpSession session = (MockHttpSession) mvc.perform(formLogin().user("Speedy").password(PASSWORD))
                .andReturn().getRequest().getSession(false);
        mvc.perform(post("/api/roll").with(csrf()).session(session)).andExpect(status().isOk());
        mvc.perform(post("/api/roll").with(csrf()).session(session))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().string("Retry-After", "1"))
                .andExpect(jsonPath("$.waitMillis").isNumber());
        assertEquals(1, players.findByUsernameKey("speedy").map(p -> rolls.countByPlayer(p)).orElseThrow(),
                "the refused roll wasn't saved");
    }

    // ---------- Logging in and out ----------

    @Test
    void loggingInWorksInAnyCaseAndShowsTheSignupName() throws Exception {
        accounts.register("LoginUser", PASSWORD, PASSWORD);
        mvc.perform(formLogin().user("LoginUser").password(PASSWORD))
                .andExpect(redirectedUrl("/")).andExpect(authenticated().withUsername("LoginUser"));
        mvc.perform(formLogin().user("loginuser").password(PASSWORD))
                .andExpect(authenticated().withUsername("LoginUser"));
    }

    @Test
    void aPvpInviteLinkStillOpensTheRoomAfterLoggingIn() throws Exception {
        accounts.register("Invited", PASSWORD, PASSWORD);
        MockHttpSession session = (MockHttpSession) mvc.perform(get("/?room=ABCDEF"))
                .andExpect(redirectedUrl("/login")).andReturn().getRequest().getSession();
        mvc.perform(post("/login").with(csrf()).session(session)
                        .param("username", "Invited").param("password", PASSWORD))
                .andExpect(redirectedUrl("http://localhost/?room=ABCDEF&continue"));
    }

    @Test
    void aWrongPasswordOrUnknownNameGoesBackWithAnError() throws Exception {
        accounts.register("WrongPw", PASSWORD, PASSWORD);
        mvc.perform(formLogin().user("WrongPw").password("not it at all"))
                .andExpect(redirectedUrl("/login?error")).andExpect(unauthenticated());
        mvc.perform(formLogin().user("Nobody_Here").password(PASSWORD))
                .andExpect(redirectedUrl("/login?error")).andExpect(unauthenticated());
        mvc.perform(get("/login").param("error", ""))
                .andExpect(content().string(containsString("Wrong username or password.")));
    }

    @Test
    void rememberMeKeepsABrowserLoggedInWithoutItsSession() throws Exception {
        accounts.register("Rememberer", PASSWORD, PASSWORD);
        MvcResult result = mvc.perform(post("/login").with(csrf())
                        .param("username", "Rememberer").param("password", PASSWORD).param("remember-me", "on"))
                .andExpect(authenticated())
                .andExpect(cookie().exists("remember-me"))
                .andReturn();
        Cookie remember = result.getResponse().getCookie("remember-me");

        // A new request with no session, only the cookie: as if the browser had been closed.
        mvc.perform(get("/api/me").cookie(remember)).andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("Rememberer"));
    }

    @Test
    void loggingOutEndsTheSession() throws Exception {
        accounts.register("Leaver", PASSWORD, PASSWORD);
        MockHttpSession session = (MockHttpSession) mvc.perform(formLogin().user("Leaver").password(PASSWORD))
                .andReturn().getRequest().getSession(false);
        mvc.perform(post("/api/roll").with(csrf()).session(session)).andExpect(status().isOk());

        mvc.perform(post("/logout").with(csrf()).session(session))
                .andExpect(redirectedUrl("/login?logout")).andExpect(unauthenticated());
        mvc.perform(post("/api/roll").with(csrf()).session(session)).andExpect(status().isUnauthorized());
    }
}
