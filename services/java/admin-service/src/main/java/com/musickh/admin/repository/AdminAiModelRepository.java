package com.musickh.admin.repository;

import com.musickh.admin.entity.AdminAiModelEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AdminAiModelRepository extends JpaRepository<AdminAiModelEntity, UUID> {
    Optional<AdminAiModelEntity> findByModelSlug(String modelSlug);
    List<AdminAiModelEntity> findAllByOrderByIsProtectedHeritageDescUpdatedAtDesc();
}
