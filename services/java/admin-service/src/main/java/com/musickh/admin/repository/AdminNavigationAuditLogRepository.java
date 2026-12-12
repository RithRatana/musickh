package com.musickh.admin.repository;

import com.musickh.admin.entity.AdminNavigationAuditLogEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface AdminNavigationAuditLogRepository extends JpaRepository<AdminNavigationAuditLogEntity, UUID> {
    List<AdminNavigationAuditLogEntity> findTop100ByOrderByCreatedAtDesc();
}
