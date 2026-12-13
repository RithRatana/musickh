package com.musickh.analytics.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;

@Service
public class ReadOnlyAnalyticsService {
    private final JdbcTemplate jdbcTemplate;

    public ReadOnlyAnalyticsService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getPlatformSummary() {
        return Map.of(
                "readOnlyEnforced", true,
                "verifiedRevenueOnly", true,
                "activeUsersCount", safeCount("SELECT COUNT(*) FROM users WHERE deleted_at IS NULL"),
                "songsCount", safeCount("SELECT COUNT(*) FROM songs WHERE deleted_at IS NULL"),
                "verifiedPaymentsCount", safeCount("SELECT COUNT(*) FROM payments WHERE UPPER(status) = 'SUCCEEDED'")
        );
    }

    private long safeCount(String sql) {
        try {
            Long val = jdbcTemplate.queryForObject(sql, Long.class);
            return val == null ? 0L : val;
        } catch (Exception e) {
            return 0L;
        }
    }
}
