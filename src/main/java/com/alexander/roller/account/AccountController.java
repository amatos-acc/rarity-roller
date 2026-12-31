package com.alexander.roller.account;

import java.util.Map;

import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseBody;

import com.alexander.roller.account.AccountService.SignupException;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * The login and sign-up pages, and {@code /api/me} for the game page. Logging in and out are
 * handled by Spring Security itself (POST /login and POST /logout); this class only shows the
 * pages and creates accounts.
 */
@Controller
public class AccountController {

    private final AccountService accounts;
    private final AuthenticationManager authenticationManager;
    private final SecurityContextRepository contextRepository;
    private final TrustedBrowsers trustedBrowsers;

    public AccountController(AccountService accounts, AuthenticationManager authenticationManager,
                             SecurityContextRepository contextRepository, TrustedBrowsers trustedBrowsers) {
        this.accounts = accounts;
        this.authenticationManager = authenticationManager;
        this.contextRepository = contextRepository;
        this.trustedBrowsers = trustedBrowsers;
    }

    /** The login page (templates/login.html). Someone already logged in goes straight to the game. */
    @GetMapping("/login")
    public String loginPage(Authentication auth) {
        return loggedIn(auth) ? "redirect:/" : "login";
    }

    @GetMapping("/signup")
    public String signupPage(Authentication auth) {
        return loggedIn(auth) ? "redirect:/" : "signup";
    }

    /** Creates the account, logs the new player in and opens the game. */
    @PostMapping("/signup")
    public String signup(@RequestParam(defaultValue = "") String username,
                         @RequestParam(defaultValue = "") String password,
                         @RequestParam(defaultValue = "") String confirm,
                         HttpServletRequest request, HttpServletResponse response, Model model) {
        try {
            accounts.register(username, password, confirm);
        } catch (SignupException e) {
            model.addAttribute("error", e.getMessage());
            model.addAttribute("username", username.trim());   // keep what they typed, never the password
            return "signup";
        }
        // Log in exactly as the login form would: check the password, then keep the result in
        // the session. A fresh session id stops anyone who knew the old one from riding along.
        Authentication auth = authenticationManager.authenticate(
                UsernamePasswordAuthenticationToken.unauthenticated(username.trim(), password));
        if (request.getSession(false) != null) request.changeSessionId();
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(auth);
        SecurityContextHolder.setContext(context);
        contextRepository.saveContext(context, request, response);
        trustedBrowsers.trust(request, response, auth.getName());   // the browser that made the account
        return "redirect:/";
    }

    /**
     * Who is logged in, for the game page: their name, and the CSRF token its "Log out" button
     * must send (and the header that rolling sends it in). {@code @ResponseBody} returns the map as JSON instead of a page.
     */
    @GetMapping("/api/me")
    @ResponseBody
    public Map<String, Object> me(Authentication auth, CsrfToken csrf) {
        return Map.of("username", auth.getName(),
                "csrf", Map.of("parameterName", csrf.getParameterName(), "headerName", csrf.getHeaderName(),
                        "token", csrf.getToken()));
    }

    private static boolean loggedIn(Authentication auth) {
        return auth != null && auth.isAuthenticated();
    }
}
