package com.musickh.admin.repository;

import com.musickh.admin.entity.AdminAiPolicyEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AdminAiPolicyRepository extends JpaRepository<AdminAiPolicyEntity, UUID> {
    Optional<AdminAiPolicyEntity> findByPolicyKey(String policyKey);
    List<AdminAiPolicyEntity> findAllByOrderByCategoryAscPolicyKeyAsc();
}
