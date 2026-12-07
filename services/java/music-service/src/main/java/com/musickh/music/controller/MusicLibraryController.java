package com.musickh.music.controller;

import com.musickh.music.entity.SongEntity;
import com.musickh.music.service.MusicLibraryService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/music")
public class MusicLibraryController {
    private final MusicLibraryService libraryService;

    public MusicLibraryController(MusicLibraryService libraryService) {
        this.libraryService = libraryService;
    }

    @GetMapping("/library")
    public Page<SongEntity> library(
            @RequestHeader("X-Actor-Id") UUID actorId,
            @RequestParam(defaultValue = "") String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return libraryService.listLibrary(actorId, q, PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100)));
    }

    @DeleteMapping("/songs/{songId}")
    public SongEntity deleteSong(@PathVariable UUID songId, @RequestHeader("X-Actor-Id") UUID actorId) {
        return libraryService.softDeleteSong(songId, actorId);
    }
}
