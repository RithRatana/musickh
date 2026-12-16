package com.musickh.admin.repository;

import com.musickh.admin.entity.AdminAiOutputQualityEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface AdminAiOutputQualityRepository extends JpaRepository<AdminAiOutputQualityEntity, UUID> {
    List<AdminAiOutputQualityEntity> findAllByOrderByCreatedAtDesc();
}
