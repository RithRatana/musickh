package com.musickh.admin.repository;

import com.musickh.admin.entity.AdminNavigationGroupEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AdminNavigationGroupRepository extends JpaRepository<AdminNavigationGroupEntity, UUID> {
    List<AdminNavigationGroupEntity> findAllByOrderBySortOrderAsc();
    List<AdminNavigationGroupEntity> findByIsActiveTrueOrderBySortOrderAsc();
    Optional<AdminNavigationGroupEntity> findByGroupKey(String groupKey);
}
