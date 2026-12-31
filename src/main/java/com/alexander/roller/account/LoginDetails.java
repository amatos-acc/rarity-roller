package com.alexander.roller.account;

import org.springframework.security.authentication.AuthenticationDetailsSource;

import jakarta.servlet.http.HttpServletRequest;

/**
 * What the login form's request says beyond the name and password: which trusted browser it
 * comes from, for the name typed, or null for a browser that isn't trusted for it. Spring
 * Security attaches this to the login as its "details", so LimitedAuthenticationManager can read
 * it without seeing the request.
 */
public record LoginDetails(String trustedBrowser) {

    /** Builds the details from each login request. */
    public static AuthenticationDetailsSource<HttpServletRequest, LoginDetails> source(TrustedBrowsers browsers) {
        return request -> new LoginDetails(browsers.check(request, request.getParameter("username")).orElse(null));
    }
}
