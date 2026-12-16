package com.musickh.gateway.repository;

import com.musickh.gateway.entity.RouteTarget;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public class RouteRegistry {
    public List<RouteTarget> findAllRoutes() {
        return List.of(
            new RouteTarget("/api/v1/auth", "auth-service", "http://localhost:8081"),
            new RouteTarget("/api/v1/users", "user-service", "http://localhost:8082"),
            new RouteTarget("/api/v1/admin", "admin-service", "http://localhost:8083"),
            new RouteTarget("/api/v1/subscriptions", "subscription-service", "http://localhost:8084"),
            new RouteTarget("/api/v1/payments", "payment-service", "http://localhost:8085"),
            new RouteTarget("/api/v1/credits", "credit-service", "http://localhost:8086"),
            new RouteTarget("/api/v1/music", "music-service", "http://localhost:8087"),
            new RouteTarget("/api/v1/ai-orchestrator", "ai-orchestrator-service", "http://localhost:8088"),
            new RouteTarget("/api/v1/notifications", "notification-service", "http://localhost:8089"),
            new RouteTarget("/api/v1/analytics", "analytics-service", "http://localhost:8090"),
            new RouteTarget("/api/v1/legacy-fallback", "apps-api-fastapi", "http://localhost:8000")
        );
    }
}
