package com.musickh.user.repository;

import com.musickh.user.entity.UserProfileEntity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface UserProfileRepository extends JpaRepository<UserProfileEntity, UUID> {
    Optional<UserProfileEntity> findByUserId(UUID userId);
    Page<UserProfileEntity> findByDisplayNameContainingIgnoreCase(String query, Pageable pageable);
}
