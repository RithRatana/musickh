package com.musickh.payment.service;

import com.musickh.payment.entity.PaymentEntity;
import com.musickh.payment.repository.PaymentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Service
public class PaymentProcessingService {
    public static final long MAX_WEBHOOK_AGE_SECONDS = 300L;

    private final PaymentRepository repository;
    private final DomainCoreService coreService;

    public PaymentProcessingService(PaymentRepository repository, DomainCoreService coreService) {
        this.repository = repository;
        this.coreService = coreService;
    }

    @Transactional
    public PaymentEntity createIntent(UUID userId, BigDecimal amountUsd, String currency, String provider, String providerRef) {
        if (amountUsd == null || amountUsd.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Amount must be positive.");
        }
        return repository.findByProviderRef(providerRef).orElseGet(() -> {
            PaymentEntity p = new PaymentEntity();
            p.setUserId(userId);
            p.setAmountUsd(amountUsd);
            p.setCurrency(currency == null ? "USD" : currency);
            p.setProvider(provider);
            p.setProviderRef(providerRef);
            p.setStatus("PENDING");
            return repository.save(p);
        });
    }

    /**
     * Verifies HMAC-SHA256 signature + replay window (<=300s) + valid state transition.
     * Duplicate webhooks for already-settled transactions are safely idempotent.
     */
    @Transactional
    public PaymentEntity processVerifiedWebhook(
            String providerRef,
            String newStatus,
            String rawPayload,
            String signatureHex,
            long timestampEpochSec,
            String webhookSecret
    ) {
        long skew = Math.abs(Instant.now().getEpochSecond() - timestampEpochSec);
        if (skew > MAX_WEBHOOK_AGE_SECONDS) {
            throw new SecurityException("Webhook timestamp outside replay protection window.");
        }
        if (!coreService.verifyHmacSignature(timestampEpochSec + "." + rawPayload, signatureHex, webhookSecret)) {
            throw new SecurityException("Invalid HMAC-SHA256 webhook signature.");
        }
        PaymentEntity p = repository.findByProviderRef(providerRef)
                .orElseThrow(() -> new IllegalArgumentException("Payment intent not found."));
        if (p.getStatus().equalsIgnoreCase(newStatus)) {
            return p; // Idempotent duplicate webhook
        }
        if ("SUCCEEDED".equalsIgnoreCase(p.getStatus()) && !"REFUNDED".equalsIgnoreCase(newStatus)) {
            throw new IllegalStateException("Invalid payment state transition from SUCCEEDED to " + newStatus);
        }
        p.setStatus(newStatus.toUpperCase());
        p.setUpdatedAt(Instant.now());
        return repository.save(p);
    }
}
