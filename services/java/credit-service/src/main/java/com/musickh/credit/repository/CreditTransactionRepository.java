package com.musickh.credit.repository;

import com.musickh.credit.entity.CreditTransactionEntity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface CreditTransactionRepository extends JpaRepository<CreditTransactionEntity, UUID> {
    Optional<CreditTransactionEntity> findByReferenceId(String referenceId);
    Page<CreditTransactionEntity> findByUserIdOrderByCreatedAtDesc(UUID userId, Pageable pageable);
}
