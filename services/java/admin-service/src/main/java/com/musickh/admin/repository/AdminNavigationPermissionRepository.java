package com.musickh.admin.repository;

import com.musickh.admin.entity.AdminNavigationPermissionEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface AdminNavigationPermissionRepository extends JpaRepository<AdminNavigationPermissionEntity, UUID> {
    List<AdminNavigationPermissionEntity> findByNavigationItemId(UUID navigationItemId);
}
