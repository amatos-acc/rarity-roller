package com.alexander.roller.account;

import java.time.Instant;
import java.util.Locale;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * A player's account: one row of the {@code player} table.
 *
 * <p>{@code @Entity} tells JPA (Hibernate) that objects of this class are saved as rows.
 * Each field maps to a column; Hibernate turns {@code usernameKey} into {@code username_key}
 * by itself. The table is created by Flyway (V1__players_and_rolls.sql), not by Hibernate.
 */
@Entity
@Table(name = "player")
public class Player {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)   // the database picks the next id
    private Long id;

    @Column(nullable = false, length = 20)
    private String username;

    /** The username in lower case, unique, so "Alex" and "alex" are the same account. */
    @Column(nullable = false, length = 20, unique = true)
    private String usernameKey;

    /** A BCrypt hash of the password (never the password itself). */
    @Column(nullable = false, length = 100)
    private String passwordHash;

    @Column(nullable = false)
    private Instant createdAt;

    /** When they last reset their history and records (null: never). Rolls before it stay saved. */
    private Instant historyResetAt;

    /** When they last reset their collection (null: never). */
    private Instant collectionResetAt;

    /** JPA needs a no-argument constructor to build objects from rows; nothing else should use it. */
    protected Player() {}

    public Player(String username, String passwordHash, Instant createdAt) {
        this.username = username;
        this.usernameKey = keyOf(username);
        this.passwordHash = passwordHash;
        this.createdAt = createdAt;
    }

    /** The form of a username used to look it up and to keep it unique. */
    public static String keyOf(String username) {
        return username.trim().toLowerCase(Locale.ROOT);
    }

    public Long getId() { return id; }
    public String getUsername() { return username; }
    public String getUsernameKey() { return usernameKey; }
    public String getPasswordHash() { return passwordHash; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getHistoryResetAt() { return historyResetAt; }
    public Instant getCollectionResetAt() { return collectionResetAt; }

    public void resetHistory(Instant at) { historyResetAt = at; }
    public void resetCollection(Instant at) { collectionResetAt = at; }

    /** From when their history counts: rolls after this moment. */
    public Instant historySince() { return historyResetAt == null ? Instant.EPOCH : historyResetAt; }

    /** From when their collection counts. */
    public Instant collectionSince() { return collectionResetAt == null ? Instant.EPOCH : collectionResetAt; }
}
