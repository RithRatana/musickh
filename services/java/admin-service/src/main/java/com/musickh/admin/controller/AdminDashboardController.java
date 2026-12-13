package com.musickh.admin.controller;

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
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequestMapping("/api/v1/admin/overview")
@PreAuthorize("hasAuthority('ROLE_ADMIN')")
public class AdminDashboardController {

    private static final long OVERVIEW_CACHE_TTL_MS = 15_000L;
    private static final long TRENDS_CACHE_TTL_MS = 30_000L;

    private final JdbcTemplate jdbc;
    private final StringRedisTemplate redis;

    private volatile CachedValue<Map<String, Object>> overviewCache;
    private final ConcurrentHashMap<Integer, CachedValue<Map<String, Object>>> trendsCache = new ConcurrentHashMap<>();

    public AdminDashboardController(JdbcTemplate jdbc, StringRedisTemplate redis) {
        this.jdbc = jdbc;
        this.redis = redis;
    }

    @GetMapping
    public Map<String, Object> overview() {
        long now = System.currentTimeMillis();
        CachedValue<Map<String, Object>> cached = overviewCache;
        if (cached != null && cached.expiresAtMs() > now) {
            return cached.value();
        }

        // Single round-trip SQL aggregation against Admin Neon PostgreSQL
        Map<String, Object> metrics = queryOverviewMetrics();
        long totalAccounts = getLong(metrics, "total_accounts");
        long activeAccounts = getLong(metrics, "active_accounts");
        long activeSessions = getLong(metrics, "active_sessions");
        long totalModels = getLong(metrics, "total_models");
        long protectedModels = getLong(metrics, "protected_models");
        long totalAuditEvents = getLong(metrics, "total_audit_events");
        long failedAuditEvents = getLong(metrics, "failed_audit_7d");
        long auditEvents7d = getLong(metrics, "audit_7d");
        long auditEventsPrev7d = getLong(metrics, "audit_prev_7d");
        long accounts7d = getLong(metrics, "accounts_7d");
        long accountsPrev7d = getLong(metrics, "accounts_prev_7d");
        long models7d = getLong(metrics, "models_7d");
        long modelsPrev7d = getLong(metrics, "models_prev_7d");

        boolean dbOk = !metrics.isEmpty() || checkDatabase();
        boolean redisOnline = checkRedis();

        Map<String, Object> infrastructure = new LinkedHashMap<>();
        infrastructure.put("database_ok", dbOk);
        infrastructure.put("database_connected", dbOk);
        infrastructure.put("redis_online", redisOnline);
        infrastructure.put("redis_connected", redisOnline);
        infrastructure.put("is_mock_mode", false);
        infrastructure.put("app_env", "production");
        infrastructure.put("environment", "production");
        infrastructure.put("storage_backend", "admin-isolated");
        infrastructure.put("gpu_worker", Map.of("online", false, "status", "not_configured"));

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

        overviewCache = new CachedValue<>(body, now + OVERVIEW_CACHE_TTL_MS);
        return body;
    }

    @GetMapping("/trends")
    public Map<String, Object> trends(@RequestParam(name = "days", defaultValue = "30") int days) {
        int clampedDays = Math.max(7, Math.min(90, days));
        long now = System.currentTimeMillis();
        CachedValue<Map<String, Object>> cached = trendsCache.get(clampedDays);
        if (cached != null && cached.expiresAtMs() > now) {
            return cached.value();
        }

        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        LocalDate startDate = today.minusDays(clampedDays - 1L);

        Map<String, Long> accountsByDay = new LinkedHashMap<>();
        Map<String, Long> modelsByDay = new LinkedHashMap<>();
        Map<String, Long> auditByDay = new LinkedHashMap<>();

        // Single UNION ALL query instead of 3 sequential DB round-trips
        String sql = "SELECT 'u' AS k, TO_CHAR(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day, COUNT(*) AS cnt "
                + "FROM admin_accounts WHERE created_at >= NOW() - (? || ' days')::interval GROUP BY day "
                + "UNION ALL "
                + "SELECT 'm' AS k, TO_CHAR(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day, COUNT(*) AS cnt "
                + "FROM admin_ai_models WHERE created_at >= NOW() - (? || ' days')::interval GROUP BY day "
                + "UNION ALL "
                + "SELECT 'a' AS k, TO_CHAR(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day, COUNT(*) AS cnt "
                + "FROM admin_audit_events WHERE created_at >= NOW() - (? || ' days')::interval GROUP BY day";
        try {
            jdbc.query(sql, rs -> {
                String k = rs.getString("k");
                String d = rs.getString("day");
                long cnt = rs.getLong("cnt");
                if ("u".equals(k)) accountsByDay.put(d, cnt);
                else if ("m".equals(k)) modelsByDay.put(d, cnt);
                else if ("a".equals(k)) auditByDay.put(d, cnt);
            }, clampedDays, clampedDays, clampedDays);
        } catch (Exception ignored) {
            // Keep zeroed series if unavailable
        }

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

        trendsCache.put(clampedDays, new CachedValue<>(body, now + TRENDS_CACHE_TTL_MS));
        return body;
    }

    private Map<String, Object> queryOverviewMetrics() {
        String sql = "SELECT "
                + "(SELECT COUNT(*) FROM admin_accounts) AS total_accounts, "
                + "(SELECT COUNT(*) FROM admin_accounts WHERE status = 'ACTIVE') AS active_accounts, "
                + "(SELECT COUNT(*) FROM admin_sessions WHERE revoked_at IS NULL AND expires_at > NOW()) AS active_sessions, "
                + "(SELECT COUNT(*) FROM admin_ai_models) AS total_models, "
                + "(SELECT COUNT(*) FROM admin_ai_models WHERE is_protected_heritage = TRUE) AS protected_models, "
                + "(SELECT COUNT(*) FROM admin_audit_events) AS total_audit_events, "
                + "(SELECT COUNT(*) FROM admin_audit_events WHERE UPPER(outcome) <> 'SUCCESS' AND created_at >= NOW() - INTERVAL '7 days') AS failed_audit_7d, "
                + "(SELECT COUNT(*) FROM admin_audit_events WHERE created_at >= NOW() - INTERVAL '7 days') AS audit_7d, "
                + "(SELECT COUNT(*) FROM admin_audit_events WHERE created_at >= NOW() - INTERVAL '14 days' AND created_at < NOW() - INTERVAL '7 days') AS audit_prev_7d, "
                + "(SELECT COUNT(*) FROM admin_accounts WHERE created_at >= NOW() - INTERVAL '7 days') AS accounts_7d, "
                + "(SELECT COUNT(*) FROM admin_accounts WHERE created_at >= NOW() - INTERVAL '14 days' AND created_at < NOW() - INTERVAL '7 days') AS accounts_prev_7d, "
                + "(SELECT COUNT(*) FROM admin_ai_models WHERE created_at >= NOW() - INTERVAL '7 days') AS models_7d, "
                + "(SELECT COUNT(*) FROM admin_ai_models WHERE created_at >= NOW() - INTERVAL '14 days' AND created_at < NOW() - INTERVAL '7 days') AS models_prev_7d";
        try {
            return jdbc.queryForMap(sql);
        } catch (Exception ignored) {
            return Map.of();
        }
    }

    private long getLong(Map<String, Object> row, String key) {
        Object val = row.get(key);
        return val instanceof Number n ? n.longValue() : 0L;
    }

    private boolean checkDatabase() {
        try {
            Integer one = jdbc.queryForObject("SELECT 1", Integer.class);
            return one != null && one == 1;
        } catch (Exception ignored) {
            return false;
        }
    }

    private boolean checkRedis() {
        try {
            String pong = redis.execute((org.springframework.data.redis.connection.RedisConnection conn) -> conn.ping());
            return pong != null && !pong.isBlank();
        } catch (Exception ignored) {
            return false;
        }
    }

    private record CachedValue<T>(T value, long expiresAtMs) {}
}
