package com.musickh.user.service;

import com.musickh.user.entity.UserProfileEntity;
import com.musickh.user.repository.UserProfileRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Service
public class UserProfileBusinessService {
    private final UserProfileRepository repository;

    public UserProfileBusinessService(UserProfileRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public UserProfileEntity getProfileForActor(UUID targetUserId, UUID actorId, String actorRole) {
        boolean isAdmin = "admin".equalsIgnoreCase(actorRole) || "super_admin".equalsIgnoreCase(actorRole);
        if (!isAdmin && !targetUserId.equals(actorId)) {
            throw new SecurityException("IDOR blocked: cannot access another user's profile.");
        }
        return repository.findByUserId(targetUserId)
                .orElseThrow(() -> new IllegalArgumentException("User profile not found."));
    }

    @Transactional
    public UserProfileEntity upsertProfile(UUID userId, String displayName, String bio, String language, String theme) {
        UserProfileEntity profile = repository.findByUserId(userId).orElseGet(() -> {
            UserProfileEntity p = new UserProfileEntity();
            p.setUserId(userId);
            return p;
        });
        if (displayName != null) profile.setDisplayName(displayName.trim());
        if (bio != null) profile.setBio(bio.trim());
        if (language != null && (language.equals("km") || language.equals("en"))) profile.setPreferredLanguage(language);
        if (theme != null && (theme.equals("dark") || theme.equals("light"))) profile.setPreferredTheme(theme);
        profile.setUpdatedAt(Instant.now());
        return repository.save(profile);
    }

    @Transactional(readOnly = true)
    public Page<UserProfileEntity> searchProfiles(String query, Pageable pageable) {
        if (query == null || query.isBlank()) {
            return repository.findAll(pageable);
        }
        return repository.findByDisplayNameContainingIgnoreCase(query.trim(), pageable);
    }
}
