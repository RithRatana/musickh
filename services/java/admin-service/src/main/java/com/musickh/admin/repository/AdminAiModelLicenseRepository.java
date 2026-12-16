package com.musickh.admin.repository;

import com.musickh.admin.entity.AdminAiModelLicenseEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AdminAiModelLicenseRepository extends JpaRepository<AdminAiModelLicenseEntity, UUID> {
    Optional<AdminAiModelLicenseEntity> findByModelSlug(String modelSlug);
    List<AdminAiModelLicenseEntity> findAllByOrderByUpdatedAtDesc();
}
