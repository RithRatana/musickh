package com.musickh.auth.repository;

import com.musickh.auth.entity.UserEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface AuthUserRepository extends JpaRepository<UserEntity, UUID> {
    Optional<UserEntity> findByEmailIgnoreCaseAndRoleAndDeletedAtIsNull(String email, String role);
}
