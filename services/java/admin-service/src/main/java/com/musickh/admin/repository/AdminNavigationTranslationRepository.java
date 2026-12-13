package com.musickh.admin.repository;

import com.musickh.admin.entity.AdminNavigationTranslationEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AdminNavigationTranslationRepository extends JpaRepository<AdminNavigationTranslationEntity, UUID> {
    List<AdminNavigationTranslationEntity> findByResourceTypeAndResourceId(String resourceType, UUID resourceId);
    Optional<AdminNavigationTranslationEntity> findByResourceTypeAndResourceIdAndLocale(String resourceType, UUID resourceId, String locale);
}
