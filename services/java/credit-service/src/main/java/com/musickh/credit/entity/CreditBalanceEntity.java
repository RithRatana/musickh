package com.musickh.credit.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "credits")
public class CreditBalanceEntity {
    @Id
    private UUID id = UUID.randomUUID();

    @Column(name = "user_id", nullable = false, unique = true)
    private UUID userId;

    @Column(nullable = false)
    private int balance = 0;

    @Column(name = "lifetime_earned", nullable = false)
    private int lifetimeEarned = 0;

    @Column(name = "lifetime_spent", nullable = false)
    private int lifetimeSpent = 0;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }
    public int getBalance() { return balance; }
    public void setBalance(int balance) { this.balance = balance; }
    public int getLifetimeEarned() { return lifetimeEarned; }
    public void setLifetimeEarned(int lifetimeEarned) { this.lifetimeEarned = lifetimeEarned; }
    public int getLifetimeSpent() { return lifetimeSpent; }
    public void setLifetimeSpent(int lifetimeSpent) { this.lifetimeSpent = lifetimeSpent; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
