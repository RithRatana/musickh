# MusicKH AI — Prioritized Stage 3 Implementation Plan

> **Prerequisite:** Do NOT execute any step below until you approve this plan. All phases preserve existing `apps/web`, `apps/api`, and Neon/local PostgreSQL data with zero resets.

---

## 1. Lightweight Local Development Profiles (Optimized for 8GB RAM Apple Silicon Mac)

Because this Mac has **8.0 GB RAM** (and Docker is not installed), **never run all 17 microservices simultaneously on this machine**. Use these 3 targeted local profiles:

| Profile | Processes Running | Est. RAM | Use Case |
|---|---|---|---|
| **Profile A — Core Working Platform** *(Default)* | PostgreSQL + Redis + `apps/web` (`:3000`) + `apps/api` (`:8000`) | ~1.4 GB | Frontend/Studio/Admin development |
| **Profile B — Strangler Slice** *(Stage 3 Java Dev)* | Profile A + `api-gateway` (`:8080`, `-Xms64m -Xmx160m`) + **1–2 target Java services** (`-Xms64m -Xmx192m` each) | ~2.1 GB | Migrating one bounded context at a time |
| **Profile C — Audio DSP Slice** *(Stage 3 Python AI Dev)* | Profile A + `services/python/audio-processing` (`:8105`) + `services/python/audio-enhancement` (`:8104`) | ~1.8 GB | Real local FFmpeg processing (GPU models remain offloaded to RunPod) |

---

## 2. Prioritized Stage 3 Execution Roadmap

### Phase 3A — Security Hardening & Strangler-Fig Gateway (Priority: Critical)
1. **Fix SEC-01 (Python AI Fail-Closed Auth)**: Require `INTERNAL_SERVICE_TOKEN` in all 6 `services/python/*/app/api/routes.py` (reject `503` if unset outside pytest).
2. **Fix SEC-03 (Remove Default DB Passwords)**: Move local DB defaults in Java `application.yml` into `application-local.yml`.
3. **Implement Real `api-gateway` (`:8080`)**:
   - Add Spring Cloud Gateway MVC with Strangler-Fig routing: forward `/api/v1/health/**`, `/api/v1/studio/**`, and migrated prefixes to Java services, and fallback all remaining `/api/v1/**` to `http://127.0.0.1:8000` (`apps/api`).
   - Preserve `Cookie`, `X-CSRF-Token`, `X-Correlation-Id`, enforce Redis rate limiting, and configure upstream connect/read timeouts.
4. **Fix SEC-02 & SEC-05 (Shared Auth/Session Verification)**:
   - Implement session cookie validation in `auth-service` (`:8081`) reading existing `sessions` & `users` tables (preserving `kh_session` vs `kh_admin_session` isolation, CSRF checks, and environment-scoped `SUPER_ADMIN` rules).
   - Mint short-lived signed internal context headers/JWTs from `api-gateway` -> downstream Java services.

### Phase 3B — First Vertical Java Slices & Financial Safety (Priority: High)
1. **Clean up `V1__baseline_schema_ownership.sql`** across Java services (remove duplicate `service_ownership_registry` DDL; make `analytics-service` strictly read-only per AUD-05).
2. **Migrate `ai-orchestrator-service` (`:8088`)**: Map real `music_engines`, `ai_providers`, `ai_agents` entities; serve `GET /api/v1/studio/engines` (enforcing `AI MusicKH`-only Studio visibility and hard `$10.00` cap).
3. **Migrate `credit-service` (`:8086`)**: Map real `credits` & `credit_transactions` tables with pessimistic row locks (`FOR UPDATE`) and unique `idempotency_key` enforcement for atomic deductions & refunds (SEC-04).
4. **Migrate `user-service` (`:8082`) & `admin-service` (`:8083`)**: Enforce `role='user'` vs `role='admin'` separation at the repository query layer + immutable `audit_logs` writes.

### Phase 3C — Real Async Messaging & CPU-Ready Python AI Integration (Priority: High)
1. **Fix RabbitMQ Definitions & Add Local Redis Queue Transport**:
   - Add missing `bindings` to `infrastructure/message-broker/rabbitmq-definitions.json`.
   - Implement lightweight Redis Streams / RQ job dispatch + consumer worker (works natively on this 8GB Mac using installed `redis-server`), matching the `contracts/asyncapi/musickh-events-v1.yaml` envelope (`correlationId`, `idempotencyKey`, retries, DLQ, cancellation).
2. **Wire Real Local FFmpeg Execution in Python Services**:
   - Implement real `ffmpeg`/`ffprobe` execution in `services/python/audio-processing` (`:8105`) and `audio-enhancement` (`:8104`) with `asyncio.Semaphore` concurrency enforcement and local/S3 file paths.
   - Port existing `apps/workers/{music,separation,rvc}` adapters into `music-generation`, `vocal-separation`, and `voice-conversion` while keeping honest `model_not_configured` status until GPU weights are deployed on RunPod.

### Phase 3D — Contract Expansion & End-to-End Integration Tests (Priority: Medium)
1. Expand `contracts/openapi/musickh-gateway-v1.yaml` & `contracts/asyncapi/musickh-events-v1.yaml` to cover every migrated endpoint and event payload.
2. Add integration tests verifying:
   - `apps/web` -> `api-gateway` (`:8080`) -> Java service + Strangler fallback (`apps/api:8000`).
   - Atomic credit deduction + refund on failed job + duplicate idempotency rejection.
   - End-to-end FFmpeg audio job via async queue + cancellation.
   - Admin vs. User cookie isolation across `api-gateway` and `auth-service`.

---

## 3. Blockers & External Dependencies (Honest Disclosure)
- **Docker (`NOT CONFIGURED`)**: Docker Desktop / OrbStack is not installed; container builds can be validated in CI or after local install.
- **RabbitMQ (`NOT CONFIGURED`)**: Not installed locally; Stage 3C will use installed `redis-server` locally while keeping AMQP config ready for staging/prod.
- **GPU AI Weights (`NOT CONFIGURED`)**: ACE-Step, Demucs, and RVC weights require GPU hosting (RunPod) — do not download on 8GB Mac.
- **External Paid Services (`NOT CONFIGURED`)**: SMTP, Payment Gateways (Stripe/ABA PayWay), and external paid AI providers remain honestly `Not Configured` until explicitly approved.
