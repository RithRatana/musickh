package com.musickh.admin.repository;

import com.musickh.admin.entity.AdminAccountEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface AdminAccountRepository extends JpaRepository<AdminAccountEntity, UUID> {
    Optional<AdminAccountEntity> findByEmailIgnoreCase(String email);
}
