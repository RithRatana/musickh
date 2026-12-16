package com.musickh.credit.service;

import com.musickh.credit.entity.CreditBalanceEntity;
import com.musickh.credit.entity.CreditTransactionEntity;
import com.musickh.credit.repository.CreditBalanceRepository;
import com.musickh.credit.repository.CreditTransactionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Service
public class CreditLedgerService {
    private final CreditBalanceRepository balanceRepository;
    private final CreditTransactionRepository txRepository;

    public CreditLedgerService(CreditBalanceRepository balanceRepository, CreditTransactionRepository txRepository) {
        this.balanceRepository = balanceRepository;
        this.txRepository = txRepository;
    }

    @Transactional
    public CreditBalanceEntity grantCredits(UUID userId, int amount, String idempotencyKey, String description) {
        if (amount <= 0) throw new IllegalArgumentException("Grant amount must be positive.");
        if (txRepository.findByReferenceId(idempotencyKey).isPresent()) {
            return balanceRepository.findByUserId(userId).orElseThrow();
        }
        CreditBalanceEntity bal = balanceRepository.findByUserIdForUpdate(userId).orElseGet(() -> {
            CreditBalanceEntity c = new CreditBalanceEntity();
            c.setUserId(userId);
            return balanceRepository.saveAndFlush(c);
        });
        bal.setBalance(bal.getBalance() + amount);
        bal.setLifetimeEarned(bal.getLifetimeEarned() + amount);
        bal.setUpdatedAt(Instant.now());
        balanceRepository.save(bal);

        CreditTransactionEntity tx = new CreditTransactionEntity();
        tx.setUserId(userId);
        tx.setAmount(amount);
        tx.setBalanceAfter(bal.getBalance());
        tx.setTxType("GRANT");
        tx.setReferenceId(idempotencyKey);
        tx.setDescription(description);
        txRepository.save(tx);
        return bal;
    }

    /**
     * Atomic credit reservation / deduction using SELECT ... FOR UPDATE (PESSIMISTIC_WRITE).
     * Idempotent by referenceId; guarantees balance never drops below 0.
     */
    @Transactional
    public CreditTransactionEntity reserveOrDeduct(UUID userId, int cost, String idempotencyKey, String txType, String description) {
        if (cost <= 0) throw new IllegalArgumentException("Credit cost must be positive.");
        if (idempotencyKey == null || idempotencyKey.isBlank()) {
            throw new IllegalArgumentException("Idempotency key is required.");
        }
        var existing = txRepository.findByReferenceId(idempotencyKey);
        if (existing.isPresent()) {
            return existing.get();
        }
        CreditBalanceEntity bal = balanceRepository.findByUserIdForUpdate(userId)
                .orElseThrow(() -> new IllegalArgumentException("Credit account not found."));
        if (bal.getBalance() < cost) {
            throw new IllegalArgumentException("Insufficient credits.");
        }
        bal.setBalance(bal.getBalance() - cost);
        bal.setLifetimeSpent(bal.getLifetimeSpent() + cost);
        bal.setUpdatedAt(Instant.now());
        balanceRepository.save(bal);

        CreditTransactionEntity tx = new CreditTransactionEntity();
        tx.setUserId(userId);
        tx.setAmount(-cost);
        tx.setBalanceAfter(bal.getBalance());
        tx.setTxType(txType);
        tx.setReferenceId(idempotencyKey);
        tx.setDescription(description);
        return txRepository.save(tx);
    }

    @Transactional
    public CreditTransactionEntity releaseOrRefund(UUID userId, int amount, String refundIdempotencyKey, String description) {
        if (amount <= 0) throw new IllegalArgumentException("Refund amount must be positive.");
        var existing = txRepository.findByReferenceId(refundIdempotencyKey);
        if (existing.isPresent()) {
            return existing.get();
        }
        CreditBalanceEntity bal = balanceRepository.findByUserIdForUpdate(userId)
                .orElseThrow(() -> new IllegalArgumentException("Credit account not found."));
        bal.setBalance(bal.getBalance() + amount);
        bal.setLifetimeSpent(Math.max(0, bal.getLifetimeSpent() - amount));
        bal.setUpdatedAt(Instant.now());
        balanceRepository.save(bal);

        CreditTransactionEntity tx = new CreditTransactionEntity();
        tx.setUserId(userId);
        tx.setAmount(amount);
        tx.setBalanceAfter(bal.getBalance());
        tx.setTxType("REFUND");
        tx.setReferenceId(refundIdempotencyKey);
        tx.setDescription(description);
        return txRepository.save(tx);
    }

    @Transactional(readOnly = true)
    public int getBalance(UUID userId) {
        return balanceRepository.findByUserId(userId).map(CreditBalanceEntity::getBalance).orElse(0);
    }
}
