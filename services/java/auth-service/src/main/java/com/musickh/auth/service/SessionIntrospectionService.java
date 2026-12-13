package com.musickh.auth.service;

import com.musickh.auth.entity.SessionEntity;
import com.musickh.auth.entity.UserEntity;
import com.musickh.auth.repository.AuthUserRepository;
import com.musickh.auth.repository.SessionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Optional;

@Service
public class SessionIntrospectionService {
    public record IntrospectionResult(boolean active, String userId, String email, String role, String reason) {}

    private final SessionRepository sessionRepository;
    private final AuthUserRepository userRepository;

    public SessionIntrospectionService(SessionRepository sessionRepository, AuthUserRepository userRepository) {
        this.sessionRepository = sessionRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public IntrospectionResult introspect(String tokenHash, String requiredScope) {
        if (tokenHash == null || tokenHash.isBlank()) {
            return new IntrospectionResult(false, null, null, null, "missing_token");
        }
        Optional<SessionEntity> sessOpt = sessionRepository.findByTokenHashAndRevokedAtIsNull(tokenHash);
        if (sessOpt.isEmpty() || sessOpt.get().getExpiresAt().isBefore(Instant.now())) {
            return new IntrospectionResult(false, null, null, null, "expired_or_revoked");
        }
        Optional<UserEntity> userOpt = userRepository.findById(sessOpt.get().getUserId());
        if (userOpt.isEmpty() || !userOpt.get().isActive() || userOpt.get().getDeletedAt() != null) {
            return new IntrospectionResult(false, null, null, null, "inactive_user");
        }
        UserEntity user = userOpt.get();
        if ("admin".equalsIgnoreCase(requiredScope) && !"admin".equalsIgnoreCase(user.getRole())) {
            return new IntrospectionResult(false, user.getId().toString(), user.getEmail(), user.getRole(), "admin_role_required");
        }
        if ("user".equalsIgnoreCase(requiredScope) && "admin".equalsIgnoreCase(user.getRole())) {
            return new IntrospectionResult(false, user.getId().toString(), user.getEmail(), user.getRole(), "admin_cookie_rejected_on_user_scope");
        }
        return new IntrospectionResult(true, user.getId().toString(), user.getEmail(), user.getRole(), "ok");
    }
}
