package com.musickh.admin.repository;

import com.musickh.admin.entity.AdminMfaRecoveryCodeEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface AdminMfaRecoveryCodeRepository extends JpaRepository<AdminMfaRecoveryCodeEntity, UUID> {
    List<AdminMfaRecoveryCodeEntity> findByAdminIdAndUsedAtIsNull(UUID adminId);
}
