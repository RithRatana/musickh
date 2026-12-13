# MusicKH AI — Monorepo Architecture Audit & Phased Migration Plan

**Date:** 2026-12-03  
**Auditor Role:** Principal Software Architect

---

## 1. Executive Audit Summary

MusicKH AI currently operates on a **verified, working monorepo layout** (`ARCHITECTURE.md`):
- **Frontend:** Single Next.js 16 app (`apps/web/`, 193 routes) serving Public, Studio, and Admin on `:3000` via host-based `middleware.ts`.
- **Active API:** FastAPI monolith (`apps/api/`, `:8000`, 57 passing tests) backing live Studio/Admin/Public requests.
- **Java Backend:** 11 Spring Boot 3.4 microservices (`services/java/`, all 11 Maven modules passing `mvn test`).
- **Python AI Backend:** 6 FastAPI AI services (`services/python/`).
- **Shared Packages:** 9 TypeScript packages (`packages/*`, passing `packages:typecheck` & `packages:test`).
- **Contracts & Infrastructure:** `contracts/{openapi,asyncapi}` and `infrastructure/{docker,docker-compose,database,redis,message-broker,storage,caddy,scripts}`.

---

## 2. Gap Analysis vs. Target Official Structure

| Target Directory | Current State | Gap / Risk Assessment |
| :--- | :--- | :--- |
| `apps/public-web/`, `apps/studio-web/`, `apps/admin-web/` | Consolidated inside `apps/web/` (193 routes) | **HIGH RISK TO SPLIT IMMEDIATELY.** Splitting requires extracting shared packages (`@musickh/ui`, `@musickh/i18n`, `@musickh/api-client`, `@musickh/config`) first AND adding a local reverse proxy (e.g. Caddy on `:3000` forwarding to `:3001`/`:3002`/`:3003`) to preserve `localhost:3000`, `studio.localhost:3000`, and `admin.localhost:3000`. |
| `services/java-api/` | Exists as `services/java/` (11 Maven modules) | **MEDIUM RISK.** Directory rename touches `pom.xml`, `docker-compose.microservices.yml`, `ARCHITECTURE.md`, and CI workflows. |
| `services/python-ai/` | Exists as `services/python/` (6 FastAPI services) | **LOW RISK.** Directory rename touches compose files and test paths. |
| `packages/{ui,api-client,typescript-config,eslint-config,i18n,config}` | `packages/ui` and `packages/config` exist; `api-client`, `typescript-config`, `eslint-config`, `i18n` do not exist yet | **LOW RISK (SAFE PHASE 1).** Can be extracted incrementally before splitting `apps/web`. |
| `contracts/{openapi,json-schemas,events,api-versioning}` | `contracts/openapi` and `contracts/asyncapi` exist | **LOW RISK (SAFE PHASE 1).** Additive directories without breaking existing references. |
| `scripts/` | Exists at `infrastructure/scripts/` | **LOW RISK.** |
| `.github/` | Exists with `.github/workflows/ci.yml` | **IMPLEMENTED** — needs updating when directories move. |

---

## 3. Recommended Zero-Downtime Phased Migration Plan

Per strict restriction (*"Do not start a large refactor without first presenting the audit and migration plan if it risks breaking existing functionality"*), no working apps or services were moved yet. Execute in 4 safe, independently verifiable phases upon approval:

1. **Phase A — Shared Packages & Contracts Extraction (Zero Breaking Changes)**
   - Extract `packages/i18n`, `packages/api-client`, `packages/typescript-config`, and `packages/eslint-config` from `apps/web/src/`.
   - Add `contracts/json-schemas/`, `contracts/events/`, and `contracts/api-versioning/`.
   - Verify `apps/web` builds using workspace package imports.
2. **Phase B — Backend Path Standardization**
   - Rename `services/java/` → `services/java-api/` and `services/python/` → `services/python-ai/`, updating `docker-compose.microservices.yml`, `.github/workflows/ci.yml`, `ARCHITECTURE.md`, and root scripts.
   - Verify `mvn test` and `pytest` pass 100%.
3. **Phase C — Frontend Split (`apps/public-web`, `apps/studio-web`, `apps/admin-web`)**
   - Extract `apps/admin-web` first (most isolated), then `apps/studio-web`, then `apps/public-web`, importing shared `@musickh/*` packages.
   - Add local Caddy reverse proxy on `:3000` routing `localhost:3000` → `public-web`, `studio.localhost:3000` → `studio-web`, `admin.localhost:3000` → `admin-web`.
   - Optionally adopt `pnpm` workspace + `turbo.json` once all 3 apps build independently.
4. **Phase D — Retire Legacy `apps/web` & Strangler-Fig `apps/api`**
   - Remove `apps/web` only after all 3 apps pass E2E auth, i18n, and route parity checks.
   - Retire `apps/api` only after `services/java-api` + `services/python-ai` achieve 100% live Studio/Admin parity.

---

## 4. Baseline Verification Results (Current Working Monorepo)

| Check | Command | Result |
| :--- | :--- | :---: |
| Shared Packages Typecheck & Tests | `npm run packages:typecheck && npm run packages:test` | **PASS** (`14/14` passed in `253ms`) |
| Frontend Lint, Typecheck & Build | `npm run web:lint && npm run web:typecheck && npm run web:build` | **PASS** (`193/193` routes) |
| Active FastAPI Backend & Security Tests | `npm run api:test` | **PASS** (`57 passed, 0 failed`) |
| Java Spring Boot Services (11 modules) | `cd services/java && mvn test -q` | **PASS** (exit `0`) |
| Production Infrastructure | Unchanged | **PASS** |
