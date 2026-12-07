# MusicKH AI — Official Monorepo Structure & Path Mapping

**Date:** 2026-12-03  
**Status:** Architecture Blueprint & Migration Plan (Current working layout preserved pending Phase-by-Phase approval)

---

## 1. Target Official Top-Level Architecture

```text
musickh-ai/
├── apps/
│   ├── public-web/          # Public marketing, discovery, docs & legal site (app.musickh.com)
│   ├── studio-web/          # Authenticated AI Music Production Workspace (studio.musickh.com)
│   └── admin-web/           # Isolated Internal Admin Console (admin.musickh.com)
├── services/
│   ├── java-api/            # Authoritative Java 21+ / Spring Boot 3.4+ business backend
│   └── python-ai/           # Python 3.11+ / FastAPI AI inference & FFmpeg audio backend
├── packages/
│   ├── ui/                  # Shared React UI primitives & design tokens
│   ├── api-client/          # Typed HTTP client & generated OpenAPI SDK
│   ├── typescript-config/   # Shared tsconfig presets
│   ├── eslint-config/       # Shared ESLint flat configs
│   ├── i18n/                # Shared EN/KH localization dictionaries & provider
│   └── config/              # Shared non-secret host/URL & env validation helpers
├── contracts/
│   ├── openapi/             # OpenAPI 3.1 REST API specifications
│   ├── json-schemas/        # Shared JSON Schema payloads
│   ├── events/              # AsyncAPI 3.0 event contracts (queues, retries, DLQ)
│   └── api-versioning/      # Versioning policy & deprecation rules
├── infrastructure/          # Docker, Compose, Redis, RabbitMQ, R2/S3, Caddy, monitoring
├── scripts/                 # Bootstrap, verification, and dev helper scripts
├── docs/                    # Architecture, API, security, development & audit docs
└── .github/                 # CI/CD workflows
```

---

## 2. Current Working Path → Target Path Mapping

| Current Working Path | Target Path | Current State | Migration Risk |
| :--- | :--- | :--- | :---: |
| `apps/web/src/app/(public routes)` | `apps/public-web/` | Working inside single Next.js 16 app (193 routes) | **HIGH** — requires extracting shared `I18nProvider`, `ThemeProvider`, `site-url.ts`, `globals.css`, and local reverse proxy for port `3000`. |
| `apps/web/src/app/(studio routes)` | `apps/studio-web/` | Working inside single Next.js 16 app (`kh_session` auth) | **HIGH** — tightly coupled to `AppShell`, `AudioPlayer`, `ToastProvider`, and `middleware.ts`. |
| `apps/web/src/app/admin/**` | `apps/admin-web/` | Working 118-page Admin Console (`kh_admin_session` auth) | **MEDIUM** — already logically isolated behind `AdminShell` and `/admin/*`. |
| `services/java/` *(11 Spring Boot modules)* | `services/java-api/` | Working Maven multi-module build (all 11 suites pass `mvn test`) | **MEDIUM** — rename/re-root updates `pom.xml`, Dockerfiles, `docker-compose.microservices.yml`, and CI paths. |
| `apps/api/` *(active FastAPI monolith)* | Strangler-Fig sunset → `services/java-api/` + `services/python-ai/` | Active live Studio/Admin upstream (`:8000`, 57 pytest passing) | **HIGH** — must remain operational until Java API covers 100% of live endpoints. |
| `services/python/` *(6 FastAPI AI services)* | `services/python-ai/` | Working FFmpeg DSP + AI queue/adapter boundaries | **LOW** — rename/re-root updates compose & pytest paths. |
| `packages/{auth,config,contracts,database,logger,queue,storage,types,ui}` | `packages/{ui,api-client,typescript-config,eslint-config,i18n,config}` | 9 shared TypeScript packages passing `packages:typecheck` & `packages:test` | **LOW** — additive extraction of `api-client`, `i18n`, `typescript-config`, `eslint-config`. |
| `contracts/{openapi,asyncapi}` | `contracts/{openapi,json-schemas,events,api-versioning}` | OpenAPI + AsyncAPI present | **LOW** — additive folders (`json-schemas`, `api-versioning`) + alias/move `asyncapi` → `events`. |
| `infrastructure/scripts/` | `scripts/` | Present under `infrastructure/scripts/` | **LOW** |

---

## 3. Package Manager & Tooling Compatibility

- **Current:** npm workspaces (`package.json` `"workspaces": ["packages/*", "apps/web"]`) + Maven (`services/java/pom.xml`) + Python venv (`apps/api/.venv`).
- **pnpm + Turborepo:** Compatible once `apps/web` is split into 3 apps, but **not** enabled yet to avoid lockfile churn and breaking existing `npm run web:*` and `.github/workflows/ci.yml` commands prior to migration approval.
