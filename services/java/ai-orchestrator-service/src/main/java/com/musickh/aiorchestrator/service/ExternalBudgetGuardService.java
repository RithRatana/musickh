package com.musickh.aiorchestrator.service;

import com.musickh.aiorchestrator.entity.AiUsageLedgerEntity;
import com.musickh.aiorchestrator.repository.AiUsageLedgerRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class ExternalBudgetGuardService {
    public static final double HARD_EXTERNAL_CAP_USD = 10.00;

    private final AiUsageLedgerRepository ledgerRepository;

    public ExternalBudgetGuardService(AiUsageLedgerRepository ledgerRepository) {
        this.ledgerRepository = ledgerRepository;
    }

    /**
     * Centralized atomic budget reservation enforcing the strict USD 10.00 hard cap
     * on external paid AI APIs. Local AI MusicKH (ACE-Step) is exempt from external spend.
     * Clients can NEVER override HARD_EXTERNAL_CAP_USD.
     */
    @Transactional
    public synchronized AiUsageLedgerEntity reserveExternalBudget(
            String providerSlug,
            UUID userId,
            String jobId,
            String idempotencyKey,
            double estimatedCostUsd
    ) {
        var existing = ledgerRepository.findByIdempotencyKey(idempotencyKey);
        if (existing.isPresent()) {
            return existing.get();
        }
        if ("ai-musickh".equalsIgnoreCase(providerSlug) || "ace-step-local".equalsIgnoreCase(providerSlug)) {
            AiUsageLedgerEntity localEntry = new AiUsageLedgerEntity();
            localEntry.setProviderSlug(providerSlug);
            localEntry.setUserId(userId);
            localEntry.setJobId(jobId);
            localEntry.setIdempotencyKey(idempotencyKey);
            localEntry.setReservedUsd(0.0);
            localEntry.setStatus("LOCAL_EXEMPT");
            return ledgerRepository.save(localEntry);
        }
        if (estimatedCostUsd <= 0.0) {
            throw new IllegalArgumentException("Estimated external cost must be positive.");
        }
        double committed = ledgerRepository.sumCommittedExternalUsd();
        if (committed + estimatedCostUsd > HARD_EXTERNAL_CAP_USD + 1e-9) {
            throw new IllegalStateException("External paid AI budget cap of USD 10.00 exceeded.");
        }
        AiUsageLedgerEntity entry = new AiUsageLedgerEntity();
        entry.setProviderSlug(providerSlug);
        entry.setUserId(userId);
        entry.setJobId(jobId);
        entry.setIdempotencyKey(idempotencyKey);
        entry.setReservedUsd(estimatedCostUsd);
        entry.setStatus("RESERVED");
        return ledgerRepository.save(entry);
    }

    @Transactional(readOnly = true)
    public double getCommittedExternalUsd() {
        return ledgerRepository.sumCommittedExternalUsd();
    }
}
