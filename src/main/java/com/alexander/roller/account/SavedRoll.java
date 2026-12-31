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

/**
 * One roll a player made: one row of the {@code saved_roll} table. The server saves it when it
 * makes the roll, so the history and the leaderboard only ever hold real rolls.
 */
@Entity
@Table(name = "saved_roll")
public class SavedRoll {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /**
     * Who rolled it. Many rolls belong to one player ({@code @ManyToOne}); LAZY means the player
     * row is only loaded if the code actually asks for it.
     */
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "player_id")
    private Player player;

    /** The roll in hundredths: -1,234.56 is -123456. */
    @Column(nullable = false)
    private long hundredths;

    /** What it scored when it was rolled, in hundredths of a point. */
    @Column(nullable = false)
    private long pointsHundredths;

    /** Its tier when it was rolled, like "Legendary". */
    @Column(nullable = false, length = 20)
    private String tier;

    /** True if it was rolled in a PvP match. */
    @Column(nullable = false)
    private boolean pvp;

    @Column(nullable = false)
    private Instant rolledAt;

    protected SavedRoll() {}

    public SavedRoll(Player player, long hundredths, long pointsHundredths, String tier, boolean pvp, Instant rolledAt) {
        this.player = player;
        this.hundredths = hundredths;
        this.pointsHundredths = pointsHundredths;
        this.tier = tier;
        this.pvp = pvp;
        this.rolledAt = rolledAt;
    }

    public Long getId() { return id; }
    public Player getPlayer() { return player; }
    public long getHundredths() { return hundredths; }
    public long getPointsHundredths() { return pointsHundredths; }
    public String getTier() { return tier; }
    public boolean isPvp() { return pvp; }
    public Instant getRolledAt() { return rolledAt; }
}
