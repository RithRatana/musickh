package com.musickh.gateway.service;

import com.musickh.gateway.config.GatewayProperties;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

@Service
public class RedisRateLimiterService {
    public record RateLimitDecision(boolean allowed, String bucket, int limit, long remaining, String backend) {}

    private record LocalWindow(long epochMinute, AtomicLong count) {}

    private final StringRedisTemplate redisTemplate;
    private final GatewayProperties props;
    private final Map<String, LocalWindow> fallbackWindows = new ConcurrentHashMap<>();

    public RedisRateLimiterService(
            ObjectProvider<StringRedisTemplate> redisTemplateProvider,
            GatewayProperties props
    ) {
        this.redisTemplate = redisTemplateProvider.getIfAvailable();
        this.props = props;
    }

    public RateLimitDecision check(String clientIp, String method, String path) {
        if (!props.isRateLimitEnabled()) {
            return new RateLimitDecision(true, "disabled", Integer.MAX_VALUE, Integer.MAX_VALUE, "disabled");
        }
        String bucket = resolveBucket(method, path);
        int limit = resolveLimit(bucket);
        long minute = Instant.now().getEpochSecond() / 60;
        String key = "musickh:rl:" + bucket + ":" + clientIp + ":" + minute;

        if (redisTemplate != null) {
            try {
                Long current = redisTemplate.opsForValue().increment(key);
                if (current != null && current == 1L) {
                    redisTemplate.expire(key, Duration.ofSeconds(65));
                }
                long count = current == null ? 1L : current;
                boolean allowed = count <= limit;
                long remaining = Math.max(0L, limit - count);
                return new RateLimitDecision(allowed, bucket, limit, remaining, "redis");
            } catch (Exception ignored) {
                // Graceful fallback when Redis is unavailable locally or in unit tests
            }
        }

        LocalWindow win = fallbackWindows.compute(key, (k, existing) -> {
            if (existing == null || existing.epochMinute() != minute) {
                return new LocalWindow(minute, new AtomicLong(0));
            }
            return existing;
        });
        long count = win.count().incrementAndGet();
        boolean allowed = count <= limit;
        long remaining = Math.max(0L, limit - count);
        return new RateLimitDecision(allowed, bucket, limit, remaining, "memory-fallback");
    }

    public boolean isRedisHealthy() {
        if (redisTemplate == null) return false;
        try {
            String pong = redisTemplate.getConnectionFactory().getConnection().ping();
            return "PONG".equalsIgnoreCase(pong);
        } catch (Exception e) {
            return false;
        }
    }

    public void resetFallbackCounters() {
        fallbackWindows.clear();
    }

    private String resolveBucket(String method, String path) {
        if ("/api/v1/auth/me".equals(path) || "/api/v1/admin/auth/me".equals(path)) {
            return "session_check";
        }
        if (path.startsWith("/api/v1/auth/") || path.startsWith("/api/v1/admin/auth/")) {
            return "auth";
        }
        if ("GET".equalsIgnoreCase(method) && path.startsWith("/api/v1/admin/")) {
            return "admin_read";
        }
        return "general";
    }

    private int resolveLimit(String bucket) {
        return switch (bucket) {
            case "auth" -> props.getAuthLimitPerMin();
            case "session_check" -> props.getSessionCheckLimitPerMin();
            case "admin_read" -> props.getAdminReadLimitPerMin();
            default -> props.getGeneralLimitPerMin();
        };
    }
}
