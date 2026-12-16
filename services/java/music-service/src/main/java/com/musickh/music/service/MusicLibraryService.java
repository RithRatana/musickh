package com.musickh.music.service;

import com.musickh.music.entity.SongEntity;
import com.musickh.music.repository.SongRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Service
public class MusicLibraryService {
    private final SongRepository songRepository;

    public MusicLibraryService(SongRepository songRepository) {
        this.songRepository = songRepository;
    }

    @Transactional
    public SongEntity createRecord(UUID userId, String title, String prompt, String genre, UUID audioFileId) {
        SongEntity s = new SongEntity();
        s.setUserId(userId);
        s.setTitle(title);
        s.setPrompt(prompt);
        s.setGenre(genre);
        s.setAudioFileId(audioFileId);
        return songRepository.save(s);
    }

    @Transactional(readOnly = true)
    public Page<SongEntity> listLibrary(UUID userId, String q, Pageable pageable) {
        if (q == null || q.isBlank()) {
            return songRepository.findByUserIdAndDeletedAtIsNullOrderByCreatedAtDesc(userId, pageable);
        }
        return songRepository.findByUserIdAndDeletedAtIsNullAndTitleContainingIgnoreCaseOrderByCreatedAtDesc(userId, q.trim(), pageable);
    }

    @Transactional
    public SongEntity softDeleteSong(UUID songId, UUID actorId) {
        SongEntity song = songRepository.findByIdAndDeletedAtIsNull(songId)
                .orElseThrow(() -> new IllegalArgumentException("Song not found."));
        if (!song.getUserId().equals(actorId)) {
            throw new SecurityException("IDOR blocked: cannot delete another user's track.");
        }
        song.setDeletedAt(Instant.now());
        song.setUpdatedAt(Instant.now());
        return songRepository.save(song);
    }
}
