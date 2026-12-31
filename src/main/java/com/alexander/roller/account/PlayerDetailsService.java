package com.alexander.roller.account;

import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

/**
 * Tells Spring Security about our players. When someone logs in, Spring Security calls
 * {@link #loadUserByUsername}, gets the stored hash back and compares the typed password with it.
 * The lookup ignores case, so "ALEX" logs in to "Alex"; the name shown afterwards is always the
 * one chosen at sign-up.
 */
@Service
public class PlayerDetailsService implements UserDetailsService {

    private final PlayerRepository players;

    public PlayerDetailsService(PlayerRepository players) {
        this.players = players;
    }

    @Override
    public UserDetails loadUserByUsername(String username) {
        Player player = players.findByUsernameKey(Player.keyOf(username))
                .orElseThrow(() -> new UsernameNotFoundException("No such player"));
        return User.withUsername(player.getUsername())
                .password(player.getPasswordHash())
                .roles("PLAYER")
                .build();
    }
}
