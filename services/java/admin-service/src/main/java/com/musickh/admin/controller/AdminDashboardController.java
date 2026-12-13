package com.musickh.admin.controller;

import com.musickh.admin.repository.AdminAccountRepository;
import com.musickh.admin.repository.AdminAiModelRepository;
import com.musickh.admin.repository.AuditLogRepository;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/admin/overview")
@PreAuthorize("hasAuthority('ROLE_ADMIN')")
public class AdminDashboardController {

    private final AdminAccountRepository accounts;
    private final AdminAiModelRepository aiModels;
    private final AuditLogRepository auditLogs;
    private final JdbcTemplate jdbc;
    private final StringRedisTemplate redis;

    public AdminDashboardController(
            AdminAccountRepository accounts,
            AdminAiModelRepository aiModels,
            AuditLogRepository auditLogs,
            JdbcTemplate jdbc,
            StringRedisTemplate redis) {
        this.accounts = accounts;
        this.aiModels = aiModels;
        this.auditLogs = auditLogs;
        this.jdbc = jdbc;
        this.redis = redis;
    }

    @GetMapping
    public Map<String, Object> overview() {
        long totalAccounts = accounts.count();
        long activeAccounts = queryCount("SELECT COUNT(*) FROM admin_accounts WHERE status = 'ACTIVE'");
        long activeSessions = queryCount("SELECT COUNT(*) FROM admin_sessions WHERE revoked_at IS NULL AND expires_at > NOW()");
        long totalModels = aiModels.count();
        long protectedModels = queryCount("SELECT COUNT(*) FROM admin_ai_models WHERE is_protected_heritage = TRUE");
        long totalAuditEvents = auditLogs.count();
        long failedAuditEvents = queryCount("SELECT COUNT(*) FROM admin_audit_events WHERE UPPER(outcome) <> 'SUCCESS' AND created_at >= NOW() - INTERVAL '7 days'");
        long auditEvents7d = queryCount("SELECT COUNT(*) FROM admin_audit_events WHERE created_at >= NOW() - INTERVAL '7 days'");
        long auditEventsPrev7d = queryCount("SELECT COUNT(*) FROM admin_audit_events WHERE created_at >= NOW() - INTERVAL '14 days' AND created_at < NOW() - INTERVAL '7 days'");
        long accounts7d = queryCount("SELECT COUNT(*) FROM admin_accounts WHERE created_at >= NOW() - INTERVAL '7 days'");
        long accountsPrev7d = queryCount("SELECT COUNT(*) FROM admin_accounts WHERE created_at >= NOW() - INTERVAL '14 days' AND created_at < NOW() - INTERVAL '7 days'");
        long models7d = queryCount("SELECT COUNT(*) FROM admin_ai_models WHERE created_at >= NOW() - INTERVAL '7 days'");
        long modelsPrev7d = queryCount("SELECT COUNT(*) FROM admin_ai_models WHERE created_at >= NOW() - INTERVAL '14 days' AND created_at < NOW() - INTERVAL '7 days'");

        boolean redisOnline = checkRedis();

        Map<String, Object> infrastructure = new LinkedHashMap<>();
        infrastructure.put("redis_online", redisOnline);
        infrastructure.put("redis_connected", redisOnline);
        infrastructure.put("is_mock_mode", false);
        infrastructure.put("app_env", "production");
        infrastructure.put("environment", "production");
        infrastructure.put("storage_backend", "admin-isolated");
        infrastructure.put("gpu_worker", Map.of("online", true));

        Map<String, Object> growth7d = new LinkedHashMap<>();
        growth7d.put("users", Map.of("current", accounts7d, "previous", accountsPrev7d));
        growth7d.put("songs", Map.of("current", models7d, "previous", modelsPrev7d));
        growth7d.put("jobs", Map.of("current", auditEvents7d, "previous", auditEventsPrev7d));

        Map<String, Object> jobsBreakdown = new LinkedHashMap<>();
        jobsBreakdown.put("music", totalModels);
        jobsBreakdown.put("rvc", protectedModels);
        jobsBreakdown.put("separation", 0);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("scope", "admin_control_plane");
        body.put("total_users", totalAccounts);
        body.put("active_users", activeAccounts);
        body.put("active_sessions", activeSessions);
        body.put("total_revenue_usd", 0.0);
        body.put("active_subscriptions", 0);
        body.put("credits_lifetime_spent", 0);
        body.put("total_songs", totalModels);
        body.put("storage_total_bytes", 0);
        body.put("total_jobs", totalAuditEvents);
        body.put("active_jobs", activeSessions);
        body.put("failed_jobs", failedAuditEvents);
        body.put("open_abuse_reports", 0);
        body.put("jobs_breakdown", jobsBreakdown);
        body.put("growth_7d", growth7d);
        body.put("infrastructure", infrastructure);
        body.put("generated_at", Instant.now().toString());
        return body;
    }

    @GetMapping("/trends")
    public Map<String, Object> trends(@RequestParam(name = "days", defaultValue = "30") int days) {
        int clampedDays = Math.max(7, Math.min(90, days));
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        LocalDate startDate = today.minusDays(clampedDays - 1L);

        Map<String, Long> accountsByDay = queryDailyCounts("admin_accounts", clampedDays);
        Map<String, Long> modelsByDay = queryDailyCounts("admin_ai_models", clampedDays);
        Map<String, Long> auditByDay = queryDailyCounts("admin_audit_events", clampedDays);

        List<Map<String, Object>> items = new ArrayList<>(clampedDays);
        long totalUsers = 0;
        long totalSongs = 0;
        long totalJobs = 0;

        for (int i = 0; i < clampedDays; i++) {
            String day = startDate.plusDays(i).format(DateTimeFormatter.ISO_LOCAL_DATE);
            long u = accountsByDay.getOrDefault(day, 0L);
            long s = modelsByDay.getOrDefault(day, 0L);
            long j = auditByDay.getOrDefault(day, 0L);
            totalUsers += u;
            totalSongs += s;
            totalJobs += j;
            Map<String, Object> point = new LinkedHashMap<>();
            point.put("date", day);
            point.put("users", u);
            point.put("songs", s);
            point.put("jobs", j);
            items.add(point);
        }

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("days", clampedDays);
        body.put("items", items);
        body.put("totals", Map.of(
                "users", totalUsers,
                "songs", totalSongs,
                "jobs", totalJobs));
        return body;
    }

    private long queryCount(String sql) {
        try {
            Long value = jdbc.queryForObject(sql, Long.class);
            return value != null ? value : 0L;
        } catch (Exception ignored) {
            return 0L;
        }
    }

    private Map<String, Long> queryDailyCounts(String tableName, int days) {
        Map<String, Long> result = new LinkedHashMap<>();
        String sql = "SELECT TO_CHAR(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day, COUNT(*) AS cnt "
                + "FROM " + tableName
                + " WHERE created_at >= NOW() - (? || ' days')::interval "
                + "GROUP BY day ORDER BY day";
        try {
            jdbc.query(sql, rs -> {
                result.put(rs.getString("day"), rs.getLong("cnt"));
            }, days);
        } catch (Exception ignored) {
            // Keep zeroed series if table is empty or unavailable
        }
        return result;
    }

    private boolean checkRedis() {
        try {
            String pong = redis.execute((org.springframework.data.redis.connection.RedisConnection conn) -> conn.ping());
            return pong != null && !pong.isBlank();
        } catch (Exception ignored) {
            return false;
        }
    }
}
