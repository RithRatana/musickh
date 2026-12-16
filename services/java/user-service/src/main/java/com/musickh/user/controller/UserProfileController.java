package com.musickh.user.controller;

import com.musickh.user.entity.UserProfileEntity;
import com.musickh.user.service.UserProfileBusinessService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/users")
public class UserProfileController {
    public record ProfileUpdateRequest(
            @Size(max = 120) String displayName,
            @Size(max = 1000) String bio,
            String preferredLanguage,
            String preferredTheme
    ) {}

    private final UserProfileBusinessService service;

    public UserProfileController(UserProfileBusinessService service) {
        this.service = service;
    }

    @GetMapping("/{userId}/profile")
    public ResponseEntity<?> getProfile(
            @PathVariable UUID userId,
            @RequestHeader("X-Actor-Id") UUID actorId,
            @RequestHeader(value = "X-Actor-Role", defaultValue = "user") String actorRole
    ) {
        try {
            return ResponseEntity.ok(service.getProfileForActor(userId, actorId, actorRole));
        } catch (SecurityException ex) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "forbidden", "message", ex.getMessage()));
        }
    }

    @PutMapping("/me/profile")
    public UserProfileEntity updateMyProfile(
            @RequestHeader("X-Actor-Id") UUID actorId,
            @Valid @RequestBody ProfileUpdateRequest req
    ) {
        return service.upsertProfile(actorId, req.displayName(), req.bio(), req.preferredLanguage(), req.preferredTheme());
    }

    @GetMapping
    public Page<UserProfileEntity> listProfiles(
            @RequestParam(defaultValue = "") String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        return service.searchProfiles(q, PageRequest.of(Math.max(page, 0), safeSize));
    }
}
