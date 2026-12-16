package com.musickh.admin.repository;

import com.musickh.admin.entity.AdminMfaFactorEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface AdminMfaFactorRepository extends JpaRepository<AdminMfaFactorEntity, UUID> {
    Optional<AdminMfaFactorEntity> findFirstByAdminIdAndRevokedAtIsNull(UUID adminId);
}
