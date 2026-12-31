package com.alexander.roller.account;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

/** One category a player has found: one row of {@code collected_category}. */
@Entity
@Table(name = "collected_category")
public class CollectedCategory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "player_id")
    private Player player;

    @Column(nullable = false, length = 80)
    private String categoryId;

    /** The first roll that found it, in hundredths. */
    @Column(nullable = false)
    private long firstHundredths;

    @Column(nullable = false)
    private Instant firstAt;

    /** How many rolls have matched it, the first one included. */
    @Column(nullable = false)
    private long times;

    protected CollectedCategory() {}

    public CollectedCategory(Player player, String categoryId, long firstHundredths, Instant firstAt) {
        this.player = player;
        this.categoryId = categoryId;
        this.firstHundredths = firstHundredths;
        this.firstAt = firstAt;
        this.times = 1;
    }

    /** Another roll matched it. Hibernate notices the change and saves it when the transaction ends. */
    public void foundAgain() {
        times++;
    }

    public String getCategoryId() { return categoryId; }
    public long getFirstHundredths() { return firstHundredths; }
    public Instant getFirstAt() { return firstAt; }
    public long getTimes() { return times; }
}
