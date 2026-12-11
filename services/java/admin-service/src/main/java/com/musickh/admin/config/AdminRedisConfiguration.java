package com.musickh.admin.config;

import io.lettuce.core.RedisURI;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.connection.RedisStandaloneConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceClientConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.boot.actuate.health.Health;
import org.springframework.boot.actuate.health.HealthIndicator;

/**
 * Admin-only Redis boundary. There is intentionally no localhost/default URL:
 * when ADMIN_REDIS_URL is absent, no Redis connection bean is created.
 */
@Configuration
public class AdminRedisConfiguration {
    @Bean
    @ConditionalOnExpression("!'${musickh.isolation.redis-url:}'.isEmpty()")
    RedisConnectionFactory adminRedisConnectionFactory(
            @Value("${musickh.isolation.redis-url}") String redisUrl
    ) {
        RedisURI uri = RedisURI.create(redisUrl);
        var server = new RedisStandaloneConfiguration(uri.getHost(), uri.getPort());
        if (uri.getPassword() != null) {
            server.setPassword(new String(uri.getPassword()));
        }
        server.setDatabase(uri.getDatabase());
        var client = LettuceClientConfiguration.builder();
        if (uri.isSsl()) {
            client.useSsl();
        }
        return new LettuceConnectionFactory(server, client.build());
    }

    @Bean
    @ConditionalOnBean(RedisConnectionFactory.class)
    @ConditionalOnMissingBean(StringRedisTemplate.class)
    StringRedisTemplate adminStringRedisTemplate(RedisConnectionFactory connectionFactory) {
        return new StringRedisTemplate(connectionFactory);
    }

    @Bean
    @ConditionalOnBean(RedisConnectionFactory.class)
    HealthIndicator adminRedisHealthIndicator(RedisConnectionFactory connectionFactory) {
        return () -> {
            try (var connection = connectionFactory.getConnection()) {
                connection.ping();
                return Health.up().withDetail("scope", "admin").build();
            } catch (RuntimeException ex) {
                return Health.down().withDetail("scope", "admin").withDetail("reason", "not reachable").build();
            }
        };
    }
}
