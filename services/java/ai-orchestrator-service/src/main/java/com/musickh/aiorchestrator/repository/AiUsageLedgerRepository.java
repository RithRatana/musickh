package com.musickh.aiorchestrator.repository;

import com.musickh.aiorchestrator.entity.AiUsageLedgerEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;
import java.util.UUID;

public interface AiUsageLedgerRepository extends JpaRepository<AiUsageLedgerEntity, UUID> {
    Optional<AiUsageLedgerEntity> findByIdempotencyKey(String idempotencyKey);

    @Query("SELECT COALESCE(SUM(CASE WHEN l.actualUsd > 0 THEN l.actualUsd ELSE l.reservedUsd END), 0.0) FROM AiUsageLedgerEntity l WHERE l.status IN ('RESERVED', 'COMPLETED')")
    double sumCommittedExternalUsd();
}
