package com.musickh.admin.controller;

import com.musickh.admin.entity.AuditLogEntity;
import com.musickh.admin.service.AdminRbacGovernanceService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/admin")
public class AdminGovernanceController {
    private final AdminRbacGovernanceService governanceService;
    private final JdbcTemplate jdbc;

    public AdminGovernanceController(AdminRbacGovernanceService governanceService, JdbcTemplate jdbc) {
        this.governanceService = governanceService;
        this.jdbc = jdbc;
    }

    @GetMapping("/audit-logs")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'PERM_admin.audit.view')")
    public Map<String, Object> listAuditLogs(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(required = false) Integer size,
            @RequestParam(name = "page_size", required = false) Integer pageSize
    ) {
        int resolvedSize = pageSize != null ? pageSize : (size != null ? size : 25);
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(resolvedSize, 1), 100);
        Page<AuditLogEntity> result = governanceService.listAuditLogs(PageRequest.of(safePage, safeSize));

        List<Map<String, Object>> normalized = result.getContent().stream().map(this::toAuditMap).toList();
        long activeSessions = queryCount("SELECT COUNT(*) FROM admin_sessions WHERE revoked_at IS NULL AND expires_at > NOW()");

        Map<String, Object> securityPosture = new LinkedHashMap<>();
        securityPosture.put("active_sessions", activeSessions);
        securityPosture.put("cookie_samesite", "strict");
        securityPosture.put("admin_cookie", "Host-Only HttpOnly");
        securityPosture.put("production_mock_guard", true);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("content", normalized);
        body.put("items", normalized);
        body.put("total", result.getTotalElements());
        body.put("totalElements", result.getTotalElements());
        body.put("totalPages", result.getTotalPages());
        body.put("number", result.getNumber());
        body.put("size", result.getSize());
        body.put("security_posture", securityPosture);
        return body;
    }

    @GetMapping("/audit-logs/export")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'PERM_admin.audit.view')")
    public ResponseEntity<byte[]> exportAuditLogs(
            @RequestParam(defaultValue = "csv") String format
    ) {
        Page<AuditLogEntity> result = governanceService.listAuditLogs(PageRequest.of(0, 500));
        if ("json".equalsIgnoreCase(format)) {
            List<Map<String, Object>> items = result.getContent().stream().map(this::toAuditMap).toList();
            StringBuilder json = new StringBuilder("[\n");
            for (int i = 0; i < items.size(); i++) {
                Map<String, Object> row = items.get(i);
                json.append("  {\"id\":\"").append(escapeJson(row.get("id")))
                        .append("\",\"action\":\"").append(escapeJson(row.get("action")))
                        .append("\",\"target_type\":\"").append(escapeJson(row.get("target_type")))
                        .append("\",\"target_id\":\"").append(escapeJson(row.get("target_id")))
                        .append("\",\"ip_address\":\"").append(escapeJson(row.get("ip_address")))
                        .append("\",\"outcome\":\"").append(escapeJson(row.get("outcome")))
                        .append("\",\"created_at\":\"").append(escapeJson(row.get("created_at")))
                        .append("\"}");
                if (i + 1 < items.size()) json.append(",");
                json.append("\n");
            }
            json.append("]\n");
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"musickh_audit_logs.json\"")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(json.toString().getBytes(StandardCharsets.UTF_8));
        }

        StringBuilder csv = new StringBuilder("id,action,target_type,target_id,ip_address,outcome,created_at\n");
        for (AuditLogEntity e : result.getContent()) {
            csv.append(csvCell(e.getId())).append(",")
                    .append(csvCell(e.getAction())).append(",")
                    .append(csvCell(e.getTargetType())).append(",")
                    .append(csvCell(e.getTargetId())).append(",")
                    .append(csvCell(e.getIpAddress())).append(",")
                    .append(csvCell(e.getOutcome())).append(",")
                    .append(csvCell(e.getCreatedAt())).append("\n");
        }
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"musickh_audit_logs.csv\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=utf-8"))
                .body(csv.toString().getBytes(StandardCharsets.UTF_8));
    }

    private Map<String, Object> toAuditMap(AuditLogEntity e) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", e.getId());
        m.put("actorAdminId", e.getActorAdminId());
        m.put("actor_admin_id", e.getActorAdminId());
        m.put("action", e.getAction());
        m.put("targetType", e.getTargetType());
        m.put("target_type", e.getTargetType());
        m.put("targetId", e.getTargetId());
        m.put("target_id", e.getTargetId());
        m.put("ipAddress", e.getIpAddress());
        m.put("ip_address", e.getIpAddress());
        m.put("outcome", e.getOutcome());
        m.put("status", e.getOutcome());
        m.put("createdAt", e.getCreatedAt() != null ? e.getCreatedAt().toString() : null);
        m.put("created_at", e.getCreatedAt() != null ? e.getCreatedAt().toString() : null);
        return m;
    }

    private long queryCount(String sql) {
        try {
            Long v = jdbc.queryForObject(sql, Long.class);
            return v != null ? v : 0L;
        } catch (Exception ignored) {
            return 0L;
        }
    }

    private String csvCell(Object value) {
        String s = value == null ? "" : String.valueOf(value);
        return "\"" + s.replace("\"", "\"\"") + "\"";
    }

    private String escapeJson(Object value) {
        if (value == null) return "";
        return String.valueOf(value)
                .replace("\\", "\\\\")
                .replace("\"", "\\\"")
                .replace("\n", "\\n")
                .replace("\r", "");
    }
}
