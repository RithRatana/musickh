package com.musickh.admin.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;

@Service
public class AdminLoginRateLimiter {
    private static final Logger log = LoggerFactory.getLogger(AdminLoginRateLimiter.class);
    private static final int MAX_REQUESTS = 20;
    private static final int MAX_RECOVERY_REQUESTS = 5;
    private static final int MAX_MFA_REQUESTS = 10;
    private static final int MAX_MUTATION_REQUESTS = 60;
    private static final int MAX_LOCAL_CLIENTS = 4096;
    private static final Duration WINDOW = Duration.ofMinutes(1);
    private static final String REDIS_KEY_PREFIX = "musickh:admin:login-rate:";
    private static final DefaultRedisScript<Long> RATE_LIMIT_SCRIPT = new DefaultRedisScript<>("""
            local count = redis.call('INCR', KEYS[1])
            if count == 1 then
              redis.call('EXPIRE', KEYS[1], ARGV[1])
            end
            return count
            """, Long.class);

    private final StringRedisTemplate redis;
    private final AdminCryptoService crypto;
    private final Map<String, Window> localWindows = new HashMap<>();
    private final AtomicBoolean redisFallbackLogged = new AtomicBoolean();

    public AdminLoginRateLimiter(ObjectProvider<StringRedisTemplate> redisTemplates, AdminCryptoService crypto) {
        this.redis = redisTemplates.getIfAvailable();
        this.crypto = crypto;
    }

    public boolean allow(String remoteAddress) {
        return allow("login", remoteAddress, MAX_REQUESTS);
    }

    public boolean allowRecovery(String remoteAddress) {
        return allow("recovery", remoteAddress, MAX_RECOVERY_REQUESTS);
    }

    public boolean allowMfa(String remoteAddress) {
        return allow("mfa", remoteAddress, MAX_MFA_REQUESTS);
    }

    public boolean allowMutation(String remoteAddress) {
        return allow("mutation", remoteAddress, MAX_MUTATION_REQUESTS);
    }

    private boolean allow(String scope, String remoteAddress, int maxRequests) {
        String clientKey = crypto.sha256(remoteAddress == null || remoteAddress.isBlank()
                ? "unknown"
                : remoteAddress);
        String redisKey = REDIS_KEY_PREFIX + scope + ":" + clientKey;
        if (redis != null) {
            try {
                Long count = redis.execute(
                        RATE_LIMIT_SCRIPT,
                        List.of(redisKey),
                        Long.toString(WINDOW.toSeconds()));
                if (count != null) {
                    return count <= maxRequests;
                }
                logRedisFallback();
            } catch (DataAccessException exception) {
                logRedisFallback();
            }
        }
        return allowLocally(redisKey, maxRequests);
    }

    private synchronized boolean allowLocally(String clientKey, int maxRequests) {
        long now = System.currentTimeMillis();
        if (localWindows.size() >= MAX_LOCAL_CLIENTS) {
            localWindows.entrySet().removeIf(entry ->
                    now - entry.getValue().startedAtMillis() >= WINDOW.toMillis());
        }

        Window window = localWindows.get(clientKey);
        if (window == null) {
            if (localWindows.size() >= MAX_LOCAL_CLIENTS) {
                return false;
            }
            window = new Window(now, 0);
        } else if (now - window.startedAtMillis() >= WINDOW.toMillis()) {
            window = new Window(now, 0);
        }

        if (window.requestCount() >= maxRequests) {
            localWindows.put(clientKey, window);
            return false;
        }
        localWindows.put(clientKey, new Window(window.startedAtMillis(), window.requestCount() + 1));
        return true;
    }

    private void logRedisFallback() {
        if (redisFallbackLogged.compareAndSet(false, true)) {
            log.warn("Admin Redis login rate limit unavailable; using a process-local limiter.");
        }
    }

    private record Window(long startedAtMillis, int requestCount) {}
}
