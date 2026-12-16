package com.musickh.credit.repository;

import com.musickh.credit.entity.CreditBalanceEntity;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface CreditBalanceRepository extends JpaRepository<CreditBalanceEntity, UUID> {
    Optional<CreditBalanceEntity> findByUserId(UUID userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT c FROM CreditBalanceEntity c WHERE c.userId = :userId")
    Optional<CreditBalanceEntity> findByUserIdForUpdate(@Param("userId") UUID userId);
}
