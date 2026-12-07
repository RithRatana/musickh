# MusicKH AI — Final Environment Architecture

> **Status:** Authoritative Architecture Specification  
> **Scope:** Local Development, Test/CI, and Production Environments

---

## 1. Approved Domain & Surface Architecture

| Surface | Production URL | Local Development URL | Auth Policy |
| :--- | :--- | :--- | :--- |
| **Public Website** | `https://app.musickh.com` | `http://localhost:3000` | Public access. **No login required**; no Google/Facebook/Apple OAuth required. |
| **User Studio** | `https://studio.musickh.com` | `http://studio.localhost:3000` | Email/Password + Social Login (**Google**, **Facebook**, **Apple**). New accounts default to `PENDING_APPROVAL`. |
| **Admin Console** | `https://admin.musickh.com` | `http://admin.localhost:3000` | Isolated Email/Password + TOTP MFA. **NEVER allows Social Login.** |
| **Central Backend API** | `https://api.musickh.com` | `http://localhost:8000` (Python) / `http://localhost:8080` (Java Gateway) | Unified API origin for OAuth callbacks, Java business APIs, and Python AI routing. |

---

## 2. Three-Layer Runtime Separation

```mermaid
flowchart TB
  subgraph Edge["Edge & DNS (Cloudflare)"]
    DNS["DNS: app / studio / admin / api.musickh.com"]
  end

  subgraph Frontend["Frontend (Next.js 16 / React 19 — apps/web)"]
    PUB["Public Site (app.musickh.com)"]
    STU["User Studio (studio.musickh.com)"]
    ADM["Admin Console (admin.musickh.com)"]
  end

  subgraph Gateway["Central API Origin (api.musickh.com)"]
    JGW["Java Spring Boot API Gateway (services/java/api-gateway)"]
    JDOM["10 Java Domain Microservices (services/java/*)"]
    PAPI["Python FastAPI Core & AI Orchestrator (apps/api)"]
  end

  subgraph AI["AI & GPU Workers (Isolated Compute)"]
    PYAI["6 Python AI Microservices (services/python/*)"]
    GPU["NVIDIA GPU Workers — RunPod (GPU_WORKER_URL)"]
  end

  subgraph Data["Managed Data & Storage"]
    NEON["Neon PostgreSQL (musickh_ai)"]
    REDIS["Upstash Redis (TLS rediss://)"]
    R2["Cloudflare R2 (musickh-ai-private-prod)"]
    RMQ["RabbitMQ (Optional Async Queue)"]
  end

  DNS --> PUB & STU & ADM & JGW
  STU & ADM --> JGW
  JGW --> JDOM
  JGW --> PAPI
  PAPI --> PYAI --> GPU
  JDOM -->|"JAVA_DATABASE_JDBC_URL (jdbc:postgresql://...)"| NEON
  PAPI -->|"PYTHON_DATABASE_URL (postgresql+psycopg://...)"| NEON
  JGW & PAPI --> REDIS
  PAPI & PYAI --> R2
  PAPI -.->|"Optional QUEUE_BACKEND=rabbitmq"| RMQ
```

---

## 3. Environment Separation & Runtime Rules

### 3.1 PostgreSQL Driver Separation (Resolved Conflict)
Python (SQLAlchemy / psycopg) and Java (Spring Data JPA / JDBC) require incompatible PostgreSQL URL prefixes:
- **Python (`apps/api`)**: Uses `PYTHON_DATABASE_URL` (`postgresql+psycopg://...` with `?sslmode=require` in production). Falls back to `DATABASE_URL` only if it is not a `jdbc:` URL. Rejects `jdbc:` URLs with an explicit `ValueError`.
- **Java (`services/java/*`)**: Uses `JAVA_DATABASE_JDBC_URL` (`jdbc:postgresql://...`), `JAVA_DATABASE_USERNAME`, and `JAVA_DATABASE_PASSWORD`. Falls back to `DATABASE_URL` / `DATABASE_USERNAME` / `DATABASE_PASSWORD` for local dev compatibility.

### 3.2 Redis TLS & Authentication (Resolved Conflict)
- **Python (`apps/api`)**: Connects via `REDIS_URL` (`rediss://default:<password>@<host>:6379` in production).
- **Java (`api-gateway`)**: Connects via `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`, and `REDIS_SSL_ENABLED=true` (supports Upstash Redis TLS out of the box without blank URI parsing errors).

### 3.3 Cloudflare R2 Storage Standardization (Resolved Conflict)
- **Canonical variables**: `STORAGE_BACKEND=r2`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_ENDPOINT_URL`, `R2_PUBLIC_URL`.
- All 6 Python AI services (`services/python/*`) accept canonical `R2_ENDPOINT_URL` and `R2_BUCKET_NAME` with backward-compatible fallback to legacy `S3_ENDPOINT` / `S3_BUCKET`.
- Bucket `musickh-ai-private-prod` MUST remain **private**; access is via server-issued signed URLs only.

### 3.4 GPU Worker Endpoint Standardization (Resolved Conflict)
- **Canonical variable**: `GPU_WORKER_URL` (e.g., `https://<pod-id>-8100.proxy.runpod.net`).
- Backward-compatible fallback: `RUNPOD_WORKER_URL`.
- Production hard-blocks `AI_MOCK_MODE=true`, `GPU_PROVIDER=mock`, and localhost worker URLs.

### 3.5 Startup Configuration Validation
`apps/api/app/core/config.py` exposes `Settings.validate_production_config()`, which verifies:
1. `DEBUG=false`, `COOKIE_SECURE=true`, `AI_MOCK_MODE=false`.
2. Non-localhost `PYTHON_DATABASE_URL` with `sslmode=require`.
3. `SECRET_KEY` and `CSRF_SECRET_KEY` are `>= 32` chars and not development defaults.
4. `REDIS_URL` uses `rediss://` TLS.
5. `API_PUBLIC_URL`, `CORS_ORIGINS`, `R2_ENDPOINT_URL`, and `GPU_WORKER_URL` use `https://` with no `localhost`.
6. Validation errors report **only variable names and rules — never secret values**.

---

## 4. Environment File Hierarchy

| File | Committed? | Purpose |
| :--- | :---: | :--- |
| `.env.example` | Yes | Complete root monorepo placeholder template |
| `.env.local.example` | Yes | Local development defaults (`localhost:3000`, local Postgres/Redis, `AI_MOCK_MODE=true`) |
| `.env.test.example` | Yes | Isolated CI / automated test suite defaults |
| `.env.production.example` | Yes | Hardened production placeholder template (`musickh.com`, Neon, Upstash, R2, RunPod) |
| `apps/web/.env.example` | Yes | Next.js frontend public & server proxy env template |
| `apps/api/.env.example` | Yes | Python FastAPI backend env template |
| `apps/workers/.env.example` | Yes | GPU / async worker env template |
| `.env`, `.env.local`, `.env.production`, `.env.test`, `*.p8`, `*.pem` | **NO (`.gitignore`)** | Real local/production secrets — never committed |
