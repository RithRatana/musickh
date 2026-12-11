package com.musickh.admin.security;

import java.util.*;
import com.musickh.admin.entity.AdminSessionEntity.SessionPurpose;

public record AdminPrincipal(UUID adminId, String email, String displayName, String role,
                             Set<String> permissions, UUID sessionId, SessionPurpose sessionPurpose) {
    public boolean hasPermission(String permission) {
        return permissions.contains("*") || permissions.contains(permission);
    }
}
