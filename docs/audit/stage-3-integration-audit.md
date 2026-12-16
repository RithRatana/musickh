# MusicKH AI — Stage 3 Integration & Production Readiness Audit

**Audit Date:** 2026-12-03  
**Audit Type:** Read-Only Architecture, Integration, Security & Production Readiness Audit  
**Scope:** Full repository (`apps/web`, `apps/api`, `apps/workers`, `services/java`, `services/python`, `packages`, `contracts`, `infrastructure`, `docs`)  
**Host Profile Audited:** Apple Silicon `arm64`, 8 CPU cores, **8.0 GB RAM** (`8,589,934,592` bytes)

---

## 1. Executive Verdict

**Overall Stage 3 Integration Readiness: `PARTIAL` (Foundation Scaffolded, Integration `NOT IMPLEMENTED`)**

- **What IS genuinely working (`PASS`):**
  - Existing production-oriented platform: `apps/web` (Next.js 16, 166 routes, 118-page Admin Console, 10 official Studio tools), `apps/api` (161 live FastAPI routes, 56/56 pytest passing), and PostgreSQL (`0005_scoped_identities`, 39 tables, 70 foreign keys, zero corruption).
  - Build & structural foundation: All 11 Java 21 Spring Boot 3.4.3 Maven modules compile and pass smoke tests (`12/12` reactor success); all 6 Python FastAPI AI service skeletons pass contract tests (`18/18` pytest); `AGENTS.md`, `ARCHITECTURE.md`, and `docs/architecture/musickh-ai-structure.mmd` exist and align.
- **What is NOT integration-ready yet (`NOT IMPLEMENTED` / `PARTIAL` / `NOT CONFIGURED`):**
  - **100% of live traffic** from `apps/web` still goes directly to legacy `apps/api` (`http://127.0.0.1:8000/api/v1`) via `apps/web/next.config.ts` and `apps/web/src/middleware.ts`. `services/java/api-gateway` does not proxy traffic yet.
  - All 11 Java services currently contain **foundation scaffolds only** (`ServiceStatusController` + placeholder `DomainAuditRecord` entity + `DomainCoreService` helper methods). None yet map the 38 real PostgreSQL tables, validate real sessions/JWTs, or expose migrated business endpoints.
  - All 6 Python AI services store job states in an **in-memory Python dictionary** and do **not** yet invoke real ACE-Step, Demucs, RVC, or FFmpeg execution (even though `ffmpeg`/`ffprobe` are installed locally and adapter logic already exists in `apps/workers/`).
  - **Async messaging (RabbitMQ / Redis consumer-producer)** is `NOT IMPLEMENTED` in both Java and Python services (`DomainEventEnvelope` has no AMQP/Redis transport; `rabbitmq-server` and `docker` are not installed locally).

---

## 2. Detailed Findings by Domain

### Finding AUD-01 — API Gateway Has No Reverse Proxy, Auth Verification, or Rate Limiting
- **Severity:** Critical
- **Affected Service / File:** `services/java/api-gateway/src/main/java/com/musickh/gateway/repository/RouteRegistry.java`, `services/java/api-gateway/pom.xml`
- **Actual Evidence:** `api-gateway` uses `spring-boot-starter-web` with a static `RouteRegistry.findAllRoutes()` list and only exposes `GET /api/v1/gateway/status`. It does not include Spring Cloud Gateway (`spring-cloud-starter-gateway-mvc` or WebFlux), HTTP forwarding, Redis rate limiting, or upstream timeout/circuit-breaker config.
- **Current Status:** `NOT IMPLEMENTED`
- **Required Fix:** Add Spring Cloud Gateway MVC (or WebFlux) Strangler-Fig routing that forwards migrated routes to Java services and unmigrated `/api/v1/**` routes to `apps/api` (`:8000`), preserving `Cookie`, `X-CSRF-Token`, `X-Correlation-Id`, and adding Redis-backed rate limiting + connect/read timeouts.
- **Dependencies:** `auth-service` token/session validation contract; Redis (`redis-server` is installed locally).
- **Recommended Implementation Order:** Phase 3A (First integration milestone).

### Finding AUD-02 — Java Services Only Contain Scaffolding (Zero Real Table Entities or Business Endpoints)
- **Severity:** Critical
- **Affected Services / Files:** All 10 domain services under `services/java/{auth,user,admin,subscription,payment,credit,music,ai-orchestrator,notification,analytics}-service/`
- **Actual Evidence:** Every DB-owning Java service contains only `ServiceStatusController` (`GET /status`), `DomainAuditRecord` (`@Table(name = "service_ownership_registry")`), and `DomainCoreService` (which has pure helper methods in `auth`, `credit`, `payment`, and `ai-orchestrator`, not wired to HTTP controllers or PostgreSQL repositories).
- **Current Status:** `PARTIAL` (Structure & Maven build `PASS`; Business CRUD & JPA mappings `NOT IMPLEMENTED`)
- **Required Fix:** Map read/write JPA entities to the existing 38 PostgreSQL tables strictly within each service's ownership boundary (using `ddl-auto: validate` against real schemas) and migrate endpoints incrementally behind `api-gateway`.
- **Dependencies:** AUD-01 (`api-gateway`), SEC-01 (Auth/Session/JWT filter).
- **Recommended Implementation Order:** Phase 3B → 3D (Auth/Admin/User first, then Credit/Subscription/Payment, then Music/AI-Orchestrator/Notification/Analytics).

### Finding AUD-03 — Python AI Services Do Not Execute Real Inference or FFmpeg Pipelines Yet
- **Severity:** Critical
- **Affected Services / Files:** `services/python/{ai-orchestrator,music-generation,vocal-separation,voice-conversion,audio-enhancement,audio-processing}/app/services/processor.py`, `app/workers/queue_worker.py`, `app/adapters/engine_adapter.py`
- **Actual Evidence:** `ServiceProcessor.submit_job()` stores a dict in `ConcurrencyLimitedWorker._jobs` and never runs background inference, never acquires `self._semaphore`, never uploads/downloads from S3/R2, and never calls existing adapters in `apps/workers/{music/ace_step_adapter.py, separation/demucs_adapter.py, rvc/rvc_adapter.py, audio/processor.py}` or local `/opt/homebrew/bin/ffmpeg`.
- **Current Status:** `PARTIAL` (HTTP contract, lazy loader registry, hardware telemetry, idempotency & cancellation `PASS`; real execution `NOT IMPLEMENTED` / GPU weights `NOT CONFIGURED`)
- **Required Fix:** Wire real `ffmpeg`/`ffprobe` subprocess execution into `audio-processing` and `audio-enhancement` first (CPU-ready locally); port `apps/workers/*` adapters into `music-generation`, `vocal-separation`, and `voice-conversion` with strict `asyncio.Semaphore` acquisition and persistent Redis/DB job state.
- **Dependencies:** AUD-04 (Async queue worker loop), S3/local storage adapter.
- **Recommended Implementation Order:** Phase 3C (`audio-processing` & `audio-enhancement` locally first, then GPU-backed services).

### Finding AUD-04 — Async Messaging Transport (RabbitMQ / Redis Queue) Is Not Wired
- **Severity:** Critical
- **Affected Services / Files:** `services/java/*/messaging/DomainEventEnvelope.java`, `services/python/*/app/workers/queue_worker.py`, `contracts/asyncapi/musickh-events-v1.yaml`, `infrastructure/message-broker/rabbitmq-definitions.json`
- **Actual Evidence:** `DomainEventEnvelope` is a Java `record` with no `spring-boot-starter-amqp` or `spring-boot-starter-data-redis` publisher/consumer. Python services have no `aio-pika` or `redis.asyncio` consumer loop. `rabbitmq-server` is `NOT INSTALLED` locally (whereas `redis-server` IS installed at `/opt/homebrew/bin/redis-server`). Furthermore, `AsyncAPI` channel `music.generation.requested.v1` has no matching queue binding in `rabbitmq-definitions.json` (which defines queues and exchanges without a `bindings` array!).
- **Current Status:** `NOT IMPLEMENTED` (plus `NOT CONFIGURED` for RabbitMQ locally)
- **Required Fix:** Add explicit `bindings` to `infrastructure/message-broker/rabbitmq-definitions.json`; implement a broker abstraction supporting Redis Streams/RQ locally (lightweight for 8GB RAM) and RabbitMQ AMQP in staging/prod, with retry backoff, DLQ routing, idempotency table/Redis key, and cancellation subscription (`musickh.jobs.cancel.v1`).
- **Dependencies:** Redis (installed locally) or RabbitMQ.
- **Recommended Implementation Order:** Phase 3C.

### Finding AUD-05 — `analytics-service` Violates Its Own Read-Only Contract
- **Severity:** Medium
- **Affected Service / File:** `services/java/analytics-service/src/main/resources/db/migration/V1__baseline_schema_ownership.sql`, `services/java/analytics-service/pom.xml`
- **Actual Evidence:** `ARCHITECTURE.md` and `docs/database/database-ownership.md` specify `analytics-service` as **read-only** with zero direct writes to operational tables, yet its Flyway migration runs `CREATE TABLE IF NOT EXISTS service_ownership_registry` and its JPA config is not set to read-only transactions.
- **Current Status:** `PARTIAL`
- **Required Fix:** Remove Flyway write migrations from `analytics-service` (or isolate it to a dedicated `analytics` schema with read-only access to `public` tables) and enforce `@Transactional(readOnly = true)` + read-only DB role (`musickh_analytics_ro`).
- **Dependencies:** PostgreSQL read-only role grant.
- **Recommended Implementation Order:** Phase 3B.

### Finding AUD-06 — Local 8GB RAM Apple Silicon Hardware Constraint vs. 17-Service Topology
- **Severity:** High
- **Affected Files:** `infrastructure/docker-compose/docker-compose.local.yml`, `docs/development/local-development.md`
- **Actual Evidence:** Verified host has **8.0 GB RAM** (`8,589,934,592` bytes) and `docker` is **not installed**. Starting 11 Spring Boot JVMs (~250–350 MB RSS each = 3.0–3.8 GB) + 6 Python services + Next.js + PostgreSQL + Redis + RabbitMQ simultaneously will exhaust physical memory and cause severe macOS swap thrashing. Also `docker-compose.local.yml` only lists `api-gateway` (missing the other 10 Java services and Postgres).
- **Current Status:** `PARTIAL` (`docker` `NOT CONFIGURED`)
- **Required Fix:** Define **3 Lightweight Local Dev Profiles** in `docs/development/local-development.md` (documented in `stage-3-implementation-plan.md`):
  1. **Core Profile (~1.4 GB RAM):** PostgreSQL + Redis + `apps/web` + `apps/api` (current working stack).
  2. **Strangler Slice Profile (~2.2 GB RAM):** Core Profile + `api-gateway` (`-Xmx160m`) + **1–2 Java services under active migration** (`-Xmx192m` each).
  3. **Audio DSP Profile (~1.8 GB RAM):** Core Profile + `audio-processing` + `audio-enhancement` (CPU FFmpeg only; GPU models offloaded to RunPod).
- **Dependencies:** None.
- **Recommended Implementation Order:** Phase 3A.
