package com.musickh.admin.repository;

import com.musickh.admin.entity.AdminAiModelTestEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AdminAiModelTestRepository extends JpaRepository<AdminAiModelTestEntity, UUID> {
    Optional<AdminAiModelTestEntity> findByTestKey(String testKey);
    List<AdminAiModelTestEntity> findAllByOrderByTestedAtDesc();
}
