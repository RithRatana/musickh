# MusicKH AI — Service Readiness Matrix (Stage 3 Audit)

> **Strict Classification Policy:** No service is marked `PASS` merely because directories, classes, Dockerfiles, or smoke tests exist. `PASS` requires verified business implementation, real data/protocol wiring, and automated tests.

## 1. Frontend & Legacy Platform (Currently Serving Production/Local Traffic)

| Component | Port | Routing / Integration | Data / Storage | Auth / RBAC | Tests | Overall Status |
|---|---|---|---|---|---|---|
| `apps/web` (Next.js 16 + 118-Page Admin + 10 Studio Tools) | `3000` | Points 100% to legacy `apps/api:8000` | Zero direct DB access | Cookie + Middleware verified | Build/Lint/TS `PASS`, 118/118 HTTP 200 | **PASS** (Legacy Integrated) |
| `apps/api` (Legacy FastAPI Monolith — 161 routes) | `8000` | Active upstream for all `/api/v1/*` | Live PostgreSQL (39 tables) | Full Admin/User isolation + MFA + RBAC | 56/56 pytest `PASS` | **PASS** (Active Strangler Upstream) |
| `apps/workers` (Legacy AI Workers) | — | Direct adapters (`ace_step`, `demucs`, `rvc`, `audio`) | Local / R2 | N/A | Unit tested partially | **PARTIAL** (Weights `NOT CONFIGURED`) |

---

## 2. Java 21 + Spring Boot 3.4.3 Microservices (`services/java/`)

| Service | Port | Build & Smoke Test | Real Business Endpoints | Real JPA Entities (38 Tables) | Auth / JWT / Internal Token | Async Broker | Overall Status |
|---|---|---|---|---|---|---|---|
| `api-gateway` | `8080` | `PASS` (Maven) | `NOT IMPLEMENTED` (no proxy) | N/A (stateless) | `NOT IMPLEMENTED` | N/A | **NOT IMPLEMENTED** (Scaffold Only) |
| `auth-service` | `8081` | `PASS` (Maven + RBAC helper test) | `NOT IMPLEMENTED` | `NOT IMPLEMENTED` (`users`, `accounts`, `sessions`) | `PARTIAL` (policy helper only) | `NOT IMPLEMENTED` | **PARTIAL** (Scaffold + Policy Helper) |
| `user-service` | `8082` | `PASS` (Maven) | `NOT IMPLEMENTED` | `NOT IMPLEMENTED` (`user_profiles`, `abuse_reports`) | `NOT IMPLEMENTED` | `NOT IMPLEMENTED` | **NOT IMPLEMENTED** (Scaffold Only) |
| `admin-service` | `8083` | `PASS` (Maven) | `NOT IMPLEMENTED` | `NOT IMPLEMENTED` (`audit_logs`, `system_settings`) | `NOT IMPLEMENTED` | `NOT IMPLEMENTED` | **NOT IMPLEMENTED** (Scaffold Only) |
| `subscription-service` | `8084` | `PASS` (Maven) | `NOT IMPLEMENTED` | `NOT IMPLEMENTED` (`plans`, `subscriptions`) | `NOT IMPLEMENTED` | `NOT IMPLEMENTED` | **NOT IMPLEMENTED** (Scaffold Only) |
| `payment-service` | `8085` | `PASS` (Maven + HMAC helper test) | `NOT IMPLEMENTED` | `NOT IMPLEMENTED` (`payments`) | `PARTIAL` (HMAC helper only) | `NOT IMPLEMENTED` | **PARTIAL** (External Gateway `NOT CONFIGURED`) |
| `credit-service` | `8086` | `PASS` (Maven + overdraft test) | `NOT IMPLEMENTED` | `NOT IMPLEMENTED` (`credits`, `credit_transactions`) | `NOT IMPLEMENTED` | `NOT IMPLEMENTED` | **PARTIAL** (Scaffold + Math Helper) |
| `music-service` | `8087` | `PASS` (Maven) | `NOT IMPLEMENTED` | `NOT IMPLEMENTED` (11 music/job tables) | `NOT IMPLEMENTED` | `NOT IMPLEMENTED` | **NOT IMPLEMENTED** (Scaffold Only) |
| `ai-orchestrator-service` | `8088` | `PASS` (Maven + Studio/$10 test) | `NOT IMPLEMENTED` | `NOT IMPLEMENTED` (14 AI/engine tables) | `PARTIAL` (policy helpers only) | `NOT IMPLEMENTED` | **PARTIAL** (Scaffold + Policy Helpers) |
| `notification-service` | `8089` | `PASS` (Maven) | `NOT IMPLEMENTED` | `NOT IMPLEMENTED` (`notifications`) | `NOT IMPLEMENTED` | `NOT IMPLEMENTED` | **NOT IMPLEMENTED** (SMTP `NOT CONFIGURED`) |
| `analytics-service` | `8090` | `PASS` (Maven) | `NOT IMPLEMENTED` | `NOT IMPLEMENTED` (Read-only views) | `NOT IMPLEMENTED` | `NOT IMPLEMENTED` | **NOT IMPLEMENTED** (Scaffold Only) |

---

## 3. Python 3.11+ FastAPI AI Microservices (`services/python/`)

| Service | Port | HTTP Contract & Pytest | Lazy Loader & Hardware Telemetry | Real Model / Binary Execution | Concurrency & Queue Consumer | Internal Auth | Overall Status |
|---|---|---|---|---|---|---|---|
| `ai-orchestrator` | `8100` | `PASS` (3/3 pytest) | `PASS` | `NOT IMPLEMENTED` (does not dispatch downstream HTTP/MQ) | `NOT IMPLEMENTED` | `PARTIAL` (fail-open if env unset) | **PARTIAL** |
| `music-generation` (ACE-Step) | `8101` | `PASS` (3/3 pytest) | `PASS` | `NOT CONFIGURED` (`ACESTEP_MODEL_PATH` unset; adapter not wired) | `NOT IMPLEMENTED` | `PARTIAL` (fail-open if env unset) | **NOT CONFIGURED** |
| `vocal-separation` (Demucs/UVR) | `8102` | `PASS` (3/3 pytest) | `PASS` | `NOT CONFIGURED` (`demucs` binary & `DEMUCS_MODEL_DIR` unset) | `NOT IMPLEMENTED` | `PARTIAL` (fail-open if env unset) | **NOT CONFIGURED** |
| `voice-conversion` (RVC v2) | `8103` | `PASS` (3/3 pytest) | `PASS` | `NOT CONFIGURED` (`RVC_MODELS_DIR` unset; adapter not wired) | `NOT IMPLEMENTED` | `PARTIAL` (fail-open if env unset) | **NOT CONFIGURED** |
| `audio-enhancement` | `8104` | `PASS` (3/3 pytest) | `PASS` (`ffmpeg` detected) | `NOT IMPLEMENTED` (`ffmpeg` installed locally, not yet invoked) | `NOT IMPLEMENTED` | `PARTIAL` (fail-open if env unset) | **PARTIAL** |
| `audio-processing` (FFmpeg) | `8105` | `PASS` (3/3 pytest) | `PASS` (`ffmpeg` detected) | `NOT IMPLEMENTED` (`ffmpeg`/`ffprobe` installed locally, not yet invoked) | `NOT IMPLEMENTED` | `PARTIAL` (fail-open if env unset) | **PARTIAL** |

---

## 4. Infrastructure, Contracts & Documentation

| Component | Status | Evidence / Notes |
|---|---|---|
| `AGENTS.md`, `ARCHITECTURE.md`, `docs/architecture/musickh-ai-structure.mmd` | **PASS** | Verified present, aligned, and Mermaid-validated |
| `contracts/openapi/musickh-gateway-v1.yaml` | **PARTIAL** | Covers `/status` routes only; needs full 161-route OpenAPI migration spec |
| `contracts/asyncapi/musickh-events-v1.yaml` | **PARTIAL** | Envelopes defined; lacks payload schemas for completion/failure/cancel events |
| `infrastructure/message-broker/rabbitmq-definitions.json` | **PARTIAL** | Exchanges & queues defined, but `bindings` array is missing; `rabbitmq-server` `NOT CONFIGURED` locally |
| `infrastructure/docker-compose/docker-compose.local.yml` | **PARTIAL** | Missing 10 Java services & Postgres; `docker` binary `NOT CONFIGURED` locally |
| `infrastructure/redis/redis.conf` | **PASS** | Valid config; `redis-server` installed locally at `/opt/homebrew/bin/redis-server` |
| `infrastructure/database/ownership-grants.sql` | **PARTIAL** | Comments only; actual `CREATE ROLE` / `GRANT` statements not yet authored |
| `infrastructure/storage/r2-s3-policy.json` | **NOT CONFIGURED** | Policy JSON authored; live Cloudflare R2 / S3 credentials not configured locally |
