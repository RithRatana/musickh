package com.musickh.admin.repository;

import com.musickh.admin.entity.AdminAiModelConfigEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AdminAiModelConfigRepository extends JpaRepository<AdminAiModelConfigEntity, UUID> {
    Optional<AdminAiModelConfigEntity> findByModelSlug(String modelSlug);
    List<AdminAiModelConfigEntity> findAllByOrderByUpdatedAtDesc();
}
