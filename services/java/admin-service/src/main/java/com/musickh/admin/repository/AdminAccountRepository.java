package com.musickh.admin.repository;

import com.musickh.admin.entity.AdminAccountEntity;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Optional;
import java.util.UUID;

public interface AdminAccountRepository extends JpaRepository<AdminAccountEntity, UUID> {
    Optional<AdminAccountEntity> findByEmailIgnoreCase(String email);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select account from AdminAccountEntity account where lower(account.email) = lower(:email)")
    Optional<AdminAccountEntity> findByEmailIgnoreCaseForUpdate(@Param("email") String email);
}
