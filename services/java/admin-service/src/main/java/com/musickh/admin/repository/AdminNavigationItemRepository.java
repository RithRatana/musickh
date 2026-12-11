package com.musickh.admin.repository;

import com.musickh.admin.entity.AdminNavigationItemEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AdminNavigationItemRepository extends JpaRepository<AdminNavigationItemEntity, UUID> {
    List<AdminNavigationItemEntity> findAllByOrderBySortOrderAsc();
    List<AdminNavigationItemEntity> findByIsActiveTrueOrderBySortOrderAsc();
    Optional<AdminNavigationItemEntity> findByItemKey(String itemKey);
}
