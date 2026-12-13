package com.musickh.admin.repository;

import com.musickh.admin.entity.AdminAiModelVersionEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AdminAiModelVersionRepository extends JpaRepository<AdminAiModelVersionEntity, UUID> {
    Optional<AdminAiModelVersionEntity> findByModelSlugAndVersionTag(String modelSlug, String versionTag);
    List<AdminAiModelVersionEntity> findAllByOrderByIsProtectedHeritageDescUpdatedAtDesc();
}
