# MusicKH AI — Target Platform Architecture (`ARCHITECTURE.md`)

> **Shared Reference:** This document is the canonical architectural blueprint for MusicKH AI. All human engineers and AI coding agents (Antigravity, Codex, etc.) must read [`AGENTS.md`](./AGENTS.md) and this file before making architectural changes.  
> **Visual Diagram:** See [`docs/architecture/musickh-ai-structure.mmd`](./docs/architecture/musickh-ai-structure.mmd).

---

## 1. Platform Overview & Technology Stack

MusicKH AI is structured into **three clearly separated layers** backed by an existing Customer data plane plus a dedicated Admin PostgreSQL/Redis control plane, an async message broker/queue, and S3-compatible object storage:

| Layer | Technology | Location | Primary Responsibility |
|---|---|---|---|
| **Frontend** | Next.js 16 + React 19 + TypeScript | `apps/web/` | Public site, Auth UI, User Dashboard, Music Studio (10 official tools), Music Library, 118-page Admin Console, i18n, responsive UI |
| **Main Business Backend** | Java 25+ + Spring Boot + JPA/Hibernate + Flyway | `services/java/` | 11 independently deployable domain microservices (Gateway, Auth, User, Admin, Subscription, Payment, Credit, Music, AI Orchestrator, Notification, Analytics) |
| **AI Inference Backend** | Python 3.11+ + FastAPI | `services/python/` | 6 independent AI & audio processing services (AI Orchestrator, Music Generation, Vocal Separation, Voice Conversion, Audio Enhancement, Audio Processing) |
| **Shared Packages & Contracts** | TypeScript + OpenAPI 3.1 + AsyncAPI 3.0 | `packages/`, `contracts/` | Acyclic shared types, schemas, API contracts, and versioned async event contracts |
| **Data & Messaging** | Customer Neon PostgreSQL + dedicated Admin PostgreSQL/Redis + RabbitMQ + S3/R2 | `infrastructure/` | Persistent relational storage (zero resets), isolated Admin state, async job queues with retry/DLQ, and audio/media object storage |

---

## 2. Target Monorepo Folder Structure

```text
musickh-ai/
├── AGENTS.md                               # Shared rules for all AI coding agents
├── ARCHITECTURE.md                         # Canonical architecture reference (this file)
├── apps/
│   ├── web/                                # Next.js 16 + React 19 + TypeScript frontend
│   ├── api/                                # Existing FastAPI monolith (Strangler-Fig migration upstream)
│   └── workers/                            # Existing AI worker scripts (incrementally extracted)
├── services/
│   ├── java/                               # Java 25+ + Spring Boot main business backend
│   │   ├── pom.xml                         # Multi-module Maven parent POM
│   │   ├── api-gateway/                    # Routing, auth, rate limiting, correlation IDs, versioning
│   │   ├── auth-service/                   # Registration, login, sessions, password reset, MFA/2FA, tokens
│   │   ├── user-service/                   # Customer profiles, preferences, verification, status, lifecycle
│   │   ├── admin-service/                  # Admin accounts, roles, RBAC, audit logs, Admin security
│   │   ├── subscription-service/           # Plans, pricing, subscriptions, renewals, history
│   │   ├── payment-service/                # Providers, transactions, verification, refunds, webhooks
│   │   ├── credit-service/                 # Balances, atomic deductions, refunds, packages, immutable ledger
│   │   ├── music-service/                  # Generation requests, job lifecycle, status, metadata, history
│   │   ├── ai-orchestrator-service/        # Engine selection, provider routing, capabilities, health, Studio policy
│   │   ├── notification-service/           # Email, in-app notifications, preferences, delivery history
│   │   └── analytics-service/              # Platform, usage, revenue, and operational metrics
│   └── python/                             # Python 3.11+ + FastAPI AI & audio inference backend
│       ├── ai-orchestrator/                # AI task routing, model selection, capability validation, status
│       ├── music-generation/               # ACE-Step music & vocal generation (lazy model loading)
│       ├── vocal-separation/               # Demucs / UVR vocal, instrumental & stem extraction
│       ├── voice-conversion/               # RVC v2 voice model management & voice conversion
│       ├── audio-enhancement/              # Denoising, cleanup, loudness normalization
│       └── audio-processing/               # FFmpeg conversion, trim/merge/mix, export, metadata
├── packages/                               # Shared packages (auth, config, contracts, database, logger, queue, storage, types, ui)
├── contracts/
│   ├── openapi/                            # OpenAPI 3.1 REST API specifications
│   └── asyncapi/                           # AsyncAPI 3.0 versioned event schemas
├── infrastructure/
│   ├── docker/                             # Base Docker image conventions
│   ├── docker-compose/                     # Local development microservices compose files
│   ├── database/                           # Non-destructive ownership & role grant SQL
│   ├── redis/                              # Redis configuration (rate limiting / queues)
│   ├── message-broker/                     # RabbitMQ exchanges, queues, retry & DLQ definitions
│   ├── storage/                            # S3 / Cloudflare R2 CORS & lifecycle policies
│   ├── monitoring/                         # Prometheus / health scrape configurations
│   ├── logging/                            # Structured JSON logging & redaction rules
│   ├── deployment/                         # Cloudflare + Java host + GPU host deployment topologies
│   ├── caddy/                              # Reverse proxy configs
│   └── scripts/                            # Operational & bootstrap scripts
├── database/
│   └── seeds/                              # Environment-scoped local & production seed scripts
└── docs/
    ├── architecture/                       # musickh-ai-structure.mmd, system-architecture.md, microservices-map.md, service-communication.md
    ├── database/                           # database-ownership.md
    ├── security/                           # security-architecture.md
    ├── api/                                # api-catalog.md
    ├── deployment/                         # deployment-guide.md
    └── development/                        # local-development.md
```

---

## 3. Service Responsibilities

### 3.1 Frontend (`apps/web/`)
- Public marketing pages, Auth UI, User Dashboard, Music Studio (preserving all 10 official tools), Music Library, Subscription & Credit UI, and the 118-page Admin Console.
- Canonical Studio URLs are host-scoped to `studio.musickh.com`: `/dashboard`, `/ai-music`, `/ai-song-cover`, `/ai-lyrics`, `/ai-video`, `/stem-splitter`, `/mix-master`, `/bpm-key`, `/pitch-speed`, `/audio-converter`, `/library`, and `/settings`. Legacy Studio URLs use 308 redirects on the Studio host; public SEO routes on `app.musickh.com` remain separate.
- Strictly communicates via authenticated backend APIs (`api-gateway` / `/api/v1/**`). Never accesses internal databases directly and never holds database credentials.
- Enforces the current Studio policy: only `AI MusicKH` is visible in Music Studio by default; external AI providers and music engines are managed exclusively in the Admin Console.

### 3.2 Java Business Microservices (`services/java/`)
Every Java service is **100% standalone** (inherits `spring-boot-starter-parent` directly with zero parent-POM coupling and a self-contained `Dockerfile`), following Clean Architecture + SOLID with standard internal layout: `config/`, `controller/`, `dto/`, `entity/`, `repository/`, `service/`, `security/`, `exception/`, `messaging/`, `resources/application.yml`, `db/migration/` (Flyway), `src/test/`, `Dockerfile`, `pom.xml`, and `README.md`.

| Service | Port | Core Responsibilities |
|---|---|---|
| `api-gateway` | `8080` | Edge routing, request authentication, rate limiting, `X-Correlation-Id`, API versioning, Strangler-Fig fallback |
| `auth-service` | `8081` | Registration, login, sessions, password reset, MFA/2FA, token management, environment-scoped Super Admin validation |
| `user-service` | `8082` | Customer profiles, preferences, verification, account status, lifecycle (`role="user"` only) |
| `admin-service` | `8083` | Independent Admin accounts, roles, permissions, RBAC, MFA, sessions, access governance, and immutable audit events |
| `subscription-service` | `8084` | Plans, pricing, active subscriptions, renewals, subscription history |
| `payment-service` | `8085` | Payment providers, transactions, payment verification, refunds, HMAC-SHA256 webhook verification |
| `credit-service` | `8086` | Credit balances, atomic deductions, refunds, credit packages, immutable credit ledger |
| `music-service` | `8087` | Music generation requests, job lifecycle, status, cancellation, music metadata, generation history |
| `ai-orchestrator-service` | `8088` | AI engine selection, provider routing, capabilities, health, model config, Studio visibility policy, hard `$10.00` cap |
| `notification-service` | `8089` | Email & in-app notifications, notification preferences, delivery history |
| `analytics-service` | `8090` | Read-only platform analytics, usage analytics, revenue reporting, operational metrics |

### 3.3 Python AI Microservices (`services/python/`)
Every Python service uses the standard internal layout: `app/{api,core,schemas,services,workers,adapters}/`, `tests/`, `requirements.txt`, `Dockerfile`, and `README.md`. All AI services enforce lazy model loading, worker concurrency limits, and honest GPU/CPU hardware telemetry.

| Service | Port | Core Responsibilities |
|---|---|---|
| `ai-orchestrator` | `8100` | AI task routing, model selection, capability validation, AI task status |
| `music-generation` | `8101` | ACE-Step integration, music & vocal generation, lazy model loading, GPU/CPU execution |
| `vocal-separation` | `8102` | Demucs & UVR vocal extraction, instrumental extraction, stem processing |
| `voice-conversion` | `8103` | Authorized RVC v2 voice model management and singing voice conversion jobs |
| `audio-enhancement` | `8104` | Audio denoising, cleanup, loudness normalization, enhancement pipelines |
| `audio-processing` | `8105` | FFmpeg format conversion, trim/merge/mix, export, metadata extraction |

---

## 4. Communication Architecture

- **Synchronous REST (`contracts/openapi/`)**: Used for low-latency request/response operations (auth, profile management, credit balance checks, admin CRUD, and job submission returning `202 Accepted`).
- **Asynchronous Events (`contracts/asyncapi/`)**: Used for long-running AI generation, vocal separation, voice conversion, audio enhancement/processing, and notification delivery.
- **Reliability Guarantees**: Versioned event envelopes (`schemaVersion: "1.0"`), `X-Correlation-Id` propagation, idempotency keys, bounded retries, dead-letter queues (`musickh.dlx.v1`), job timeouts, failure recovery, and job cancellation (`musickh.jobs.cancel.v1`).
- **Local Phase 3C transport**: Redis Streams with service-owned persistent job snapshots and consumer-group retry/DLQ handling is used when Redis is configured; CPU-only tests retain an explicit in-memory fallback. RabbitMQ remains the staging/production AMQP transport and is defined by `infrastructure/message-broker/rabbitmq-definitions.json`.
- **CPU execution boundary**: `audio-processing` and `audio-enhancement` execute FFmpeg asynchronously behind bounded semaphores. GPU model services publish jobs and remain `model_not_configured` until ACE-Step, Demucs/UVR, or RVC weights/worker endpoints are configured.
- **Canonical GPU worker boundary**: The Java AI orchestrator's server-side `GpuWorkerClient` may call the authenticated `apps/workers/gpu_server.py` readiness and inference contracts using `GPU_WORKER_URL` with `RUNPOD_WORKER_URL` fallback. This client does not replace the existing queue or job lifecycle; the Java conversion-job consumer and persistence migration remain pending while the live path is `apps/api` → `apps/workers/worker_runner.py`.

---

## 5. Database Ownership

Customer services continue to preserve the existing **Neon PostgreSQL** cluster with **zero resets**. Admin uses a separate physical database and credential boundary, accepts only `ADMIN_DATABASE_JDBC_URL`, `ADMIN_DATABASE_USERNAME`, and `ADMIN_DATABASE_PASSWORD`, and fails closed when they are absent. Admin migrations are additive Flyway migrations in that dedicated database; there is no `DATABASE_URL` fallback and no Admin ownership of customer tables. First-login MFA uses a short-lived, enrollment-only session that is promoted to a full Admin session only after valid TOTP verification. Admin Redis uses `ADMIN_REDIS_URL` and is not shared:

- Customer project `musickh` uses its `develop` branch for Local Development and its `production` branch for Production.
- Admin project `musickh-ai-admin` uses the `production` branch in both environments. Local Admin writes therefore affect Production Admin data.
- Customer API/worker containers must not receive Admin database or Admin Redis credentials. The frontend receives no database credentials.
- Alembic and Flyway are not run automatically at service startup; migration execution requires a reviewed backup and explicit approval.

| Owning Service | Exclusive Tables |
|---|---|
| `auth-service` | `users`, `accounts`, `sessions` |
| `user-service` | `user_profiles`, `abuse_reports` |
| `admin-service` | Dedicated Admin database: `admin_accounts`, `admin_roles`, `admin_permissions`, `admin_sessions`, `admin_mfa_factors`, `admin_invitations`, `admin_access_requests`, `admin_policies`, `admin_audit_events` |
| `subscription-service` | `plans`, `subscriptions` |
| `payment-service` | `payments` |
| `credit-service` | `credits`, `credit_transactions` |
| `music-service` | `projects`, `songs`, `generation_jobs`, `conversion_jobs`, `separation_jobs`, `processing_events`, `audio_stems`, `uploaded_files`, `generated_files`, `voice_models`, `voice_model_authorizations` |
| `ai-orchestrator-service` | `ai_agents`, `ai_providers`, `ai_provider_secrets`, `ai_models`, `ai_tools`, `ai_workflows`, `ai_workflow_runs`, `ai_agent_executions`, `ai_conversations`, `ai_messages`, `ai_knowledge_sources`, `music_engines`, `music_engine_secrets`, `ai_provider_usage_ledger` |
| `notification-service` | `notifications` |
| `analytics-service` | Read-only analytical queries (zero direct writes to operational tables) |
| `services/python/*` | **Zero direct database writes** (stateless compute + S3/R2 + async result events) |

---

## 6. Security Principles

1. **Separated Authorization Domains**: Admin accounts and customer accounts use separate login flows, separate session cookies, separate APIs, and strict server-side RBAC.
2. **Environment-Scoped Super Admin Policy**:
   - **Local Development**: `dev@rithratana.com` = `SUPER_ADMIN` only in local.
   - **Production**: `admin@rithratana.com` = `SUPER_ADMIN`; `support@rithratana.com` = `ADMIN` only.
   - Privileges are never granted by email alone; verified database roles + environment guards are enforced server-side.
3. **Defense in Depth**: Spring Security, input validation, rate limiting, CSRF protection on cookie-authenticated mutations, IDOR checks, encrypted provider secret storage, HMAC webhook verification, safe file upload validation, and immutable audit logging.

---

## 7. Local Development & Deployment Boundaries

- **Vercel (Frontend / Edge)**: Hosts `apps/web` (Next.js 16) across `app.musickh.com`, `studio.musickh.com`, and `admin.musickh.com` using `apps/web/vercel.json` and first-party `/api/v1/*` rewrites to the backend API.
- **Contabo VPS (Backend Hosting)**: Hosts Dockerized `apps/api`, `apps/workers`, `redis`, and `caddy` (`api.musickh.com`) via `infrastructure/docker-compose/docker-compose.contabo.yml` and `infrastructure/caddy/Caddyfile.contabo` (and supports containerized JVM 21 Java microservices as they are migrated).
- **Independent Python AI / GPU Worker Hosting**: Dedicated GPU nodes (e.g., RunPod / NVIDIA CUDA hosts) for `music-generation`, `vocal-separation`, and `voice-conversion`; standard CPU containers for `audio-processing`, `audio-enhancement`, and `ai-orchestrator`.
- **Database & Storage**: Existing **Neon PostgreSQL** (`sslmode=require`, zero resets) + **Cloudflare R2** (S3-compatible object storage).
- **Deployment Guide**: See [`docs/deployment/vercel-contabo-deploy.md`](./docs/deployment/vercel-contabo-deploy.md) and [`infrastructure/deployment/.env.contabo.example`](./infrastructure/deployment/.env.contabo.example).
- **Local Development**: See [`docs/development/local-development.md`](./docs/development/local-development.md) and [`infrastructure/docker-compose/docker-compose.local.yml`](./infrastructure/docker-compose/docker-compose.local.yml).
