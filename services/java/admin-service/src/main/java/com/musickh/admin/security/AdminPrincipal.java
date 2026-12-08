package com.musickh.admin.security;

import java.util.*;

public record AdminPrincipal(UUID adminId, String email, String displayName, String role, Set<String> permissions) {
    public boolean hasPermission(String permission) {
        return permissions.contains("*") || permissions.contains(permission);
    }
}
