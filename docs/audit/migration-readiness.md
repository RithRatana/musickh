# MusicKH AI — Migration & Compatibility Readiness Audit

## 1. Existing Platform Compatibility Verification

| Check | Evidence | Status |
|---|---|---|
| Next.js 16 Frontend (`apps/web`) | `npm run web:lint` & `web:typecheck` green; 166 routes including 118-page Admin Console & 10 Studio Tools | **PASS** |
| Legacy FastAPI (`apps/api`) | 161 live routes; `56/56` pytest passing; zero breaking changes introduced | **PASS** |
| PostgreSQL Data & Schema | 39 tables (38 domain + `alembic_version` at `0005_scoped_identities`), 70 foreign keys, zero resets | **PASS** |
| Admin Console Permissions | `SUPER_ADMIN` / `ADMIN` / `USER` isolation intact (`0` cross-role leaks) | **PASS** |
| Studio Visibility Policy | Only `AI MusicKH` visible in Studio by default; external engines hidden | **PASS** |

---

## 2. Exact Legacy `apps/api` Dependency Inventory (161 Active Routes)

Currently, `apps/web/next.config.ts` rewrites `/api/v1/:path*` → `http://127.0.0.1:8000/api/v1/:path*`, and `apps/web/src/middleware.ts` verifies sessions against `http://127.0.0.1:8000/api/v1/{auth,admin/auth}/me`. **100% of active endpoints still depend on legacy `apps/api`:**

| Legacy Route Prefix (`apps/api`) | Route Count | Target Java Microservice | Migration Complexity |
|---|---|---|---|
| `/api/v1/admin/*` | 110 | `admin-service`, `user-service`, `ai-orchestrator-service`, `subscription-service`, `payment-service`, `analytics-service` | High (split cleanly by domain prefix) |
| `/api/v1/song-conversion/*` | 9 | `music-service` + `services/python/voice-conversion` | High (async pipeline + RVC) |
| `/api/v1/auth/*` | 8 | `auth-service` | High (cookie + MFA + CSRF parity) |
| `/api/v1/library/*` | 8 | `music-service` | Medium |
| `/api/v1/jobs/*` | 7 | `music-service` + `credit-service` + `ai-orchestrator-service` | High (atomic credits + async dispatch) |
| `/api/v1/users/*` | 6 | `user-service` | Low (good early Strangler slice) |
| `/api/v1/projects/*` | 5 | `music-service` | Low |
| `/api/v1/audio-dsp/*` | 3 | `music-service` + `services/python/audio-processing` | Low (FFmpeg ready locally!) |
| `/api/v1/health/*` | 2 | `api-gateway` | Low (first cutover slice) |
| `/api/v1/studio/*` | 2 | `ai-orchestrator-service` | Low (Studio `AI MusicKH` policy) |
| `/api/v1/support/*` | 1 | `user-service` / `admin-service` | Low |

---

## 3. Database Migration & Cross-Service Foreign Key Audit (70 Real FKs)

Live read-only inspection of `information_schema.table_constraints` confirmed **70 foreign keys** across the 38 domain tables. Key cross-service coupling findings:

### Finding MIG-01 — Cross-Service Foreign Keys Prevent Immediate Physical DB Split
- **Severity:** High
- **Actual Evidence:**
  - **20+ tables** across `user-service`, `admin-service`, `subscription-service`, `payment-service`, `credit-service`, `music-service`, `ai-orchestrator-service`, and `notification-service` hold `FOREIGN KEY (...user_id) REFERENCES public.users(id)` (`auth-service`).
  - `payments.subscription_id -> subscriptions(id)` (`payment-service` -> `subscription-service`).
  - `abuse_reports.target_job_id -> conversion_jobs(id)` and `abuse_reports.target_voice_model_id -> voice_models(id)` (`user-service` -> `music-service`).
- **Current Status:** `PARTIAL` (Safe on shared Neon PostgreSQL cluster; `BLOCKED` for physical DB split)
- **Required Fix:** Keep all services on the **single existing Neon PostgreSQL cluster** during Stage 3 & Stage 4 using logical table ownership and per-service Flyway history tables (`flyway_schema_history_<service>`). Enforce **no cross-service SQL writes** via service-specific PostgreSQL roles (`GRANT SELECT/INSERT/UPDATE` only on owned tables). Defer physical DB splitting to Stage 5+ once cross-service FKs are replaced with domain UUIDs + async events.

### Finding MIG-02 — Dual Migration Tooling Risk (Alembic vs. Flyway)
- **Severity:** High
- **Affected Files:** `apps/api/alembic/versions/0001..0005`, `services/java/*/src/main/resources/db/migration/V1__baseline_schema_ownership.sql`
- **Actual Evidence:** All 10 DB-owning Java services currently share the same placeholder table name (`service_ownership_registry`) in their `V1__baseline_schema_ownership.sql`. While `CREATE TABLE IF NOT EXISTS` won't crash, multiple services must never compete to migrate the same table, and Alembic (`apps/api`) vs. Flyway (`services/java`) must never alter the same table simultaneously.
- **Current Status:** `PARTIAL`
- **Required Fix:** Freeze Alembic schema changes for any table the moment ownership transfers to a Java service; replace placeholder `service_ownership_registry` with read-only validation baselines (`SELECT 1;`) until real additive Flyway migrations are needed for each service's owned tables.
