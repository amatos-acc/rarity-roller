package com.alexander.roller.account;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Reads and saves players. This is only an interface: Spring Data writes the class behind it
 * at startup, and turns each method name into a query (findByUsernameKey becomes
 * "select ... from player where username_key = ?").
 */
public interface PlayerRepository extends JpaRepository<Player, Long> {

    Optional<Player> findByUsernameKey(String usernameKey);

    boolean existsByUsernameKey(String usernameKey);
}
