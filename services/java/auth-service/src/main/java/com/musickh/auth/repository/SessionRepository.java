package com.musickh.auth.repository;

import com.musickh.auth.entity.SessionEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface SessionRepository extends JpaRepository<SessionEntity, UUID> {
    Optional<SessionEntity> findByTokenHashAndRevokedAtIsNull(String tokenHash);
}
