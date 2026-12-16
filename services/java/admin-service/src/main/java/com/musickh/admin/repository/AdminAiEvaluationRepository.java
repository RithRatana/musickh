package com.musickh.admin.repository;

import com.musickh.admin.entity.AdminAiEvaluationEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AdminAiEvaluationRepository extends JpaRepository<AdminAiEvaluationEntity, UUID> {
    Optional<AdminAiEvaluationEntity> findByEvaluationKey(String evaluationKey);
    List<AdminAiEvaluationEntity> findAllByOrderByEvaluatedAtDesc();
}
