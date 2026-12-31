package com.alexander.roller.account;

import java.time.Instant;
import java.time.LocalDate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

/** A category a player's rolls matched on one day: one row of {@code found_category_day}. */
@Entity
@Table(name = "found_category_day")
public class FoundCategoryDay {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "player_id")
    private Player player;

    /** The date in the leaderboard's time zone. */
    @Column(name = "found_on", nullable = false)
    private LocalDate day;

    @Column(nullable = false, length = 80)
    private String categoryId;

    /** The first roll that day that matched it. */
    @Column(nullable = false)
    private Instant firstAt;

    protected FoundCategoryDay() {}

    public FoundCategoryDay(Player player, LocalDate day, String categoryId, Instant firstAt) {
        this.player = player;
        this.day = day;
        this.categoryId = categoryId;
        this.firstAt = firstAt;
    }

    public LocalDate getDay() { return day; }
    public String getCategoryId() { return categoryId; }
    public Instant getFirstAt() { return firstAt; }
}
