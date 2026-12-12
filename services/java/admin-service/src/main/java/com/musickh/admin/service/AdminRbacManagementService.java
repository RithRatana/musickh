package com.musickh.admin.service;

import com.musickh.admin.entity.AdminTeamEntity;
import com.musickh.admin.entity.AdminTeamMemberEntity;
import com.musickh.admin.repository.AdminAccountRepository;
import com.musickh.admin.repository.AdminSessionRepository;
import com.musickh.admin.repository.AdminTeamMemberRepository;
import com.musickh.admin.repository.AdminTeamRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

@Service
public class AdminRbacManagementService {
    private final JdbcTemplate jdbc;
    private final AdminRbacGovernanceService governance;
    private final AdminTeamRepository teams;
    private final AdminTeamMemberRepository teamMembers;
    private final AdminAccountRepository accounts;
    private final AdminSessionRepository sessions;

    public AdminRbacManagementService(
            JdbcTemplate jdbc,
            AdminRbacGovernanceService governance,
            AdminTeamRepository teams,
            AdminTeamMemberRepository teamMembers,
            AdminAccountRepository accounts,
            AdminSessionRepository sessions) {
        this.jdbc = jdbc;
        this.governance = governance;
        this.teams = teams;
        this.teamMembers = teamMembers;
        this.accounts = accounts;
        this.sessions = sessions;
    }

    public record RoleDto(
            UUID id,
            String roleKey,
            String description,
            boolean isSystemRole,
            List<String> permissions,
            long memberCount) {}

    public record PermissionDto(
            UUID id,
            String permissionKey,
            String description,
            List<String> roles) {}

    public record TeamMemberDto(
            UUID adminId,
            String email,
            String displayName,
            String teamRole,
            Instant joinedAt) {}

    public record TeamDto(
            UUID id,
            String teamKey,
            String name,
            String description,
            boolean isActive,
            List<TeamMemberDto> members) {}

    @Transactional(readOnly = true)
    public List<RoleDto> listRoles() {
        List<Map<String, Object>> roleRows = jdbc.queryForList(
                "SELECT id, role_key, description, is_system_role FROM admin_roles ORDER BY is_system_role DESC, role_key ASC");
        List<RoleDto> result = new ArrayList<>();
        for (Map<String, Object> row : roleRows) {
            UUID roleId = UUID.fromString(row.get("id").toString());
            List<String> perms = jdbc.query(
                    "SELECT p.permission_key FROM admin_permissions p " +
                            "JOIN admin_role_permissions rp ON rp.permission_id = p.id " +
                            "WHERE rp.role_id = ? ORDER BY p.permission_key ASC",
                    (rs, n) -> rs.getString(1),
                    roleId);
            Long members = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM admin_account_roles WHERE role_id = ?",
                    Long.class,
                    roleId);
            result.add(new RoleDto(
                    roleId,
                    row.get("role_key").toString(),
                    row.get("description").toString(),
                    Boolean.TRUE.equals(row.get("is_system_role")),
                    perms,
                    members != null ? members : 0L));
        }
        return result;
    }

    @Transactional
    public RoleDto createRole(UUID actorId, String actorRole, String roleKey, String description, List<String> permissionKeys, String ip) {
        if (!"SUPER_ADMIN".equalsIgnoreCase(actorRole)) {
            throw new SecurityException("Only SUPER_ADMIN may create Admin roles.");
        }
        String normalizedKey = roleKey.trim().toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9_]", "_");
        if (normalizedKey.isBlank() || "SUPER_ADMIN".equals(normalizedKey)) {
            throw new IllegalArgumentException("Invalid or reserved role key.");
        }
        Integer exists = jdbc.queryForObject("SELECT COUNT(*) FROM admin_roles WHERE role_key = ?", Integer.class, normalizedKey);
        if (exists != null && exists > 0) {
            throw new IllegalArgumentException("Role key already exists: " + normalizedKey);
        }
        UUID roleId = UUID.randomUUID();
        jdbc.update("INSERT INTO admin_roles (id, role_key, description, is_system_role) VALUES (?, ?, ?, FALSE)",
                roleId, normalizedKey, description.trim());
        assignPermissionsToRole(roleId, permissionKeys);
        governance.recordAudit(actorId, "admin.role.created", "admin_role", roleId.toString(), ip);
        return listRoles().stream().filter(r -> r.id().equals(roleId)).findFirst().orElseThrow();
    }

    @Transactional
    public RoleDto updateRolePermissions(UUID actorId, String actorRole, UUID roleId, List<String> permissionKeys, String ip) {
        if (!"SUPER_ADMIN".equalsIgnoreCase(actorRole)) {
            throw new SecurityException("Only SUPER_ADMIN may update role permissions.");
        }
        List<Map<String, Object>> rows = jdbc.queryForList(
                "SELECT role_key, is_system_role FROM admin_roles WHERE id = ?", roleId);
        if (rows.isEmpty()) {
            throw new NoSuchElementException("Role not found.");
        }
        String roleKey = rows.get(0).get("role_key").toString();
        if ("SUPER_ADMIN".equalsIgnoreCase(roleKey)) {
            throw new SecurityException("SUPER_ADMIN permissions cannot be modified.");
        }
        jdbc.update("DELETE FROM admin_role_permissions WHERE role_id = ?", roleId);
        assignPermissionsToRole(roleId, permissionKeys);
        List<UUID> affectedAdmins = jdbc.query(
                "SELECT admin_id FROM admin_account_roles WHERE role_id = ?",
                (rs, n) -> UUID.fromString(rs.getString(1)),
                roleId);
        Instant now = Instant.now();
        for (UUID affectedId : affectedAdmins) {
            sessions.revokeAllActiveForAdmin(affectedId, now);
        }
        governance.recordAudit(actorId, "admin.role.permissions_updated", "admin_role", roleId.toString(), ip);
        return listRoles().stream().filter(r -> r.id().equals(roleId)).findFirst().orElseThrow();
    }

    @Transactional(readOnly = true)
    public List<PermissionDto> listPermissions() {
        List<Map<String, Object>> rows = jdbc.queryForList(
                "SELECT id, permission_key, description FROM admin_permissions ORDER BY permission_key ASC");
        List<PermissionDto> result = new ArrayList<>();
        for (Map<String, Object> row : rows) {
            UUID permId = UUID.fromString(row.get("id").toString());
            List<String> roles = jdbc.query(
                    "SELECT r.role_key FROM admin_roles r " +
                            "JOIN admin_role_permissions rp ON rp.role_id = r.id " +
                            "WHERE rp.permission_id = ? ORDER BY r.role_key ASC",
                    (rs, n) -> rs.getString(1),
                    permId);
            result.add(new PermissionDto(
                    permId,
                    row.get("permission_key").toString(),
                    row.get("description").toString(),
                    roles));
        }
        return result;
    }

    @Transactional
    public Map<String, Object> assignAdminRole(UUID actorId, String actorRole, UUID targetAdminId, String requestedRoleKey, String ip) {
        var target = accounts.findById(targetAdminId).orElseThrow(() -> new NoSuchElementException("Admin account not found."));
        String currentRole = jdbc.query(
                "SELECT r.role_key FROM admin_roles r JOIN admin_account_roles ar ON ar.role_id = r.id WHERE ar.admin_id = ?",
                (rs, n) -> rs.getString(1),
                targetAdminId).stream().findFirst().orElse("ADMIN");

        Long activeSuperAdmins = jdbc.queryForObject(
                "SELECT COUNT(DISTINCT a.id) FROM admin_accounts a " +
                        "JOIN admin_account_roles ar ON ar.admin_id = a.id " +
                        "JOIN admin_roles r ON r.id = ar.role_id " +
                        "WHERE r.role_key = 'SUPER_ADMIN' AND a.status = 'ACTIVE'",
                Long.class);
        governance.assertRoleChangeAllowed(
                actorRole, actorId, targetAdminId, currentRole, requestedRoleKey,
                activeSuperAdmins != null ? activeSuperAdmins : 0L);

        List<UUID> roleIds = jdbc.query(
                "SELECT id FROM admin_roles WHERE role_key = ?",
                (rs, n) -> UUID.fromString(rs.getString(1)),
                requestedRoleKey.trim().toUpperCase(Locale.ROOT));
        if (roleIds.isEmpty()) {
            throw new IllegalArgumentException("Unknown role key: " + requestedRoleKey);
        }
        jdbc.update("DELETE FROM admin_account_roles WHERE admin_id = ?", targetAdminId);
        jdbc.update("INSERT INTO admin_account_roles (admin_id, role_id) VALUES (?, ?)", targetAdminId, roleIds.get(0));
        sessions.revokeAllActiveForAdmin(targetAdminId, Instant.now());
        governance.recordAudit(actorId, "admin.account.role_assigned", "admin_account", targetAdminId.toString(), ip);
        return Map.of("adminId", target.getId(), "email", target.getEmail(), "roleKey", requestedRoleKey.trim().toUpperCase(Locale.ROOT));
    }

    @Transactional(readOnly = true)
    public List<TeamDto> listTeams() {
        Map<UUID, com.musickh.admin.entity.AdminAccountEntity> accountMap = new HashMap<>();
        accounts.findAll().forEach(a -> accountMap.put(a.getId(), a));
        return teams.findAllByOrderByNameAsc().stream().map(t -> {
            List<TeamMemberDto> members = teamMembers.findByTeamId(t.getId()).stream()
                    .map(m -> {
                        var acc = accountMap.get(m.getAdminId());
                        return new TeamMemberDto(
                                m.getAdminId(),
                                acc != null ? acc.getEmail() : m.getAdminId().toString(),
                                acc != null ? acc.getDisplayName() : "Unknown",
                                m.getTeamRole(),
                                m.getJoinedAt());
                    })
                    .toList();
            return new TeamDto(t.getId(), t.getTeamKey(), t.getName(), t.getDescription(), t.isActive(), members);
        }).toList();
    }

    @Transactional
    public TeamDto createTeam(UUID actorId, String teamKey, String name, String description, String ip) {
        String key = teamKey.trim().toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9_-]", "-");
        if (key.isBlank()) throw new IllegalArgumentException("Team key is required.");
        if (teams.findByTeamKey(key).isPresent()) {
            throw new IllegalArgumentException("Team key already exists: " + key);
        }
        AdminTeamEntity team = new AdminTeamEntity();
        team.setId(UUID.randomUUID());
        team.setTeamKey(key);
        team.setName(name.trim());
        team.setDescription(description != null ? description.trim() : "");
        team.setActive(true);
        team.setCreatedAt(Instant.now());
        team.setUpdatedAt(Instant.now());
        teams.save(team);
        governance.recordAudit(actorId, "admin.team.created", "admin_team", team.getId().toString(), ip);
        return new TeamDto(team.getId(), team.getTeamKey(), team.getName(), team.getDescription(), team.isActive(), List.of());
    }

    @Transactional
    public TeamDto addTeamMember(UUID actorId, UUID teamId, UUID adminId, String teamRole, String ip) {
        teams.findById(teamId).orElseThrow(() -> new NoSuchElementException("Team not found."));
        accounts.findById(adminId).orElseThrow(() -> new NoSuchElementException("Admin account not found."));
        AdminTeamMemberEntity member = new AdminTeamMemberEntity();
        member.setTeamId(teamId);
        member.setAdminId(adminId);
        member.setTeamRole(teamRole != null && !teamRole.isBlank() ? teamRole.trim().toUpperCase(Locale.ROOT) : "MEMBER");
        member.setJoinedAt(Instant.now());
        teamMembers.save(member);
        governance.recordAudit(actorId, "admin.team.member_added", "admin_team", teamId.toString(), ip);
        return listTeams().stream().filter(t -> t.id().equals(teamId)).findFirst().orElseThrow();
    }

    @Transactional
    public void removeTeamMember(UUID actorId, UUID teamId, UUID adminId, String ip) {
        teamMembers.deleteByTeamIdAndAdminId(teamId, adminId);
        governance.recordAudit(actorId, "admin.team.member_removed", "admin_team", teamId.toString(), ip);
    }

    private void assignPermissionsToRole(UUID roleId, List<String> permissionKeys) {
        if (permissionKeys == null) return;
        for (String key : permissionKeys) {
            if (key == null || key.isBlank()) continue;
            List<UUID> permIds = jdbc.query(
                    "SELECT id FROM admin_permissions WHERE permission_key = ?",
                    (rs, n) -> UUID.fromString(rs.getString(1)),
                    key.trim());
            if (!permIds.isEmpty()) {
                jdbc.update("INSERT INTO admin_role_permissions (role_id, permission_id) VALUES (?, ?)", roleId, permIds.get(0));
            }
        }
    }
}
