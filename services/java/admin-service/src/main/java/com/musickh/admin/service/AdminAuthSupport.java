package com.musickh.admin.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import java.util.*;
import java.time.Instant;

@Service
public class AdminAuthSupport {
    private final JdbcTemplate jdbc;
    public AdminAuthSupport(JdbcTemplate jdbc) { this.jdbc = jdbc; }
    public String primaryRole(UUID adminId) {
        return jdbc.query("SELECT r.role_key FROM admin_roles r JOIN admin_account_roles ar ON ar.role_id = r.id WHERE ar.admin_id = ? ORDER BY CASE r.role_key WHEN 'SUPER_ADMIN' THEN 0 ELSE 1 END LIMIT 1", rs -> rs.next() ? rs.getString(1) : "ADMIN", adminId);
    }
    public Set<String> permissions(UUID adminId) {
        Set<String> permissions = new HashSet<>(jdbc.query("SELECT p.permission_key FROM admin_permissions p JOIN admin_role_permissions rp ON rp.permission_id = p.id JOIN admin_account_roles ar ON ar.role_id = rp.role_id WHERE ar.admin_id = ?", (rs, n) -> rs.getString(1), adminId));
        permissions.addAll(jdbc.query("SELECT permission_key FROM admin_temporary_grants WHERE admin_id = ? AND revoked_at IS NULL AND expires_at > CURRENT_TIMESTAMP", (rs, n) -> rs.getString(1), adminId));
        return permissions;
    }
}
