package com.musickh.admin.repository;

import com.musickh.admin.entity.AdminSessionEntity;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface AdminSessionRepository extends JpaRepository<AdminSessionEntity, UUID> {
    @Query("select s from AdminSessionEntity s where s.tokenHash = :hash and s.revokedAt is null and s.expiresAt > :now")
    Optional<AdminSessionEntity> findActive(@Param("hash") String hash, @Param("now") Instant now);

    @Modifying
    @Query("update AdminSessionEntity s set s.revokedAt = :now where s.id = :id and s.revokedAt is null")
    int revoke(@Param("id") UUID id, @Param("now") Instant now);

    @Modifying
    @Query("update AdminSessionEntity s set s.revokedAt = :now where s.adminId = :adminId and s.revokedAt is null")
    int revokeAllActiveForAdmin(@Param("adminId") UUID adminId, @Param("now") Instant now);
}
