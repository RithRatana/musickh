package com.musickh.music.repository;

import com.musickh.music.entity.SongEntity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface SongRepository extends JpaRepository<SongEntity, UUID> {
    Page<SongEntity> findByUserIdAndDeletedAtIsNullOrderByCreatedAtDesc(UUID userId, Pageable pageable);
    Page<SongEntity> findByUserIdAndDeletedAtIsNullAndTitleContainingIgnoreCaseOrderByCreatedAtDesc(UUID userId, String title, Pageable pageable);
    Optional<SongEntity> findByIdAndDeletedAtIsNull(UUID id);
}
