# MusicKH AI — System Architecture

## Three-Layer Architecture
1. **Frontend (`apps/web/`)**: Next.js 16 + React 19 + TypeScript (Public site, Studio with 10 official tools, 118-page Admin Console). Never accesses internal databases directly.
2. **Main Business Backend (`services/java/`)**: 11 independently deployable Java 25 + Spring Boot 3.5 microservices (`api-gateway`, `auth-service`, `user-service`, `admin-service`, `subscription-service`, `payment-service`, `credit-service`, `music-service`, `ai-orchestrator-service`, `notification-service`, `analytics-service`) with Spring Security, JPA/Hibernate, and Flyway.
3. **Python AI Inference Backend (`services/python/`)**: 6 independent FastAPI services (`ai-orchestrator`, `music-generation`, `vocal-separation`, `voice-conversion`, `audio-enhancement`, `audio-processing`) using lazy model loading, concurrency semaphores, and GPU/CPU health telemetry.

```mermaid
flowchart LR
  WEB["apps/web (Next.js 16)"] --> GW["api-gateway :8080"]
  GW --> JAVA["10 Domain Java Services :8081-8090"]
  JAVA --> DB[("Neon PostgreSQL")]
  JAVA --> MQ["RabbitMQ / Redis Queue"]
  MQ --> PY["6 Python AI Services :8100-8105"]
  PY --> S3[("S3 / Cloudflare R2")]
```
