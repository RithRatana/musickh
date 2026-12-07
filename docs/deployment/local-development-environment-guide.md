# MusicKH AI — Local Development Environment Guide

> **Goal:** Run the complete MusicKH AI stack locally (`localhost:3000`, `studio.localhost:3000`, `admin.localhost:3000`, `localhost:8000`) safely without touching production infrastructure.

---

## 1. Local Domains

| Surface | Local URL | Notes |
| :--- | :--- | :--- |
| Public Website | `http://localhost:3000` | Public landing & marketing pages |
| User Studio | `http://studio.localhost:3000` | Studio app (resolves to `127.0.0.1` automatically on macOS/Chrome) |
| Admin Console | `http://admin.localhost:3000` | Admin console (`dev@rithratana.com` = local `SUPER_ADMIN` only) |
| Python FastAPI | `http://localhost:8000` | Core API + local mock AI mode |
| Java API Gateway | `http://localhost:8080` | Optional local Spring Boot gateway |

---

## 2. Quick Setup from Templates

Copy placeholder templates into local untracked `.env` files (**never overwrite an existing `.env` with real credentials**):

```bash
cp -n .env.local.example .env
cp -n apps/web/.env.example apps/web/.env.local
cp -n apps/api/.env.example apps/api/.env
cp -n apps/workers/.env.example apps/workers/.env
```

---

## 3. Local Defaults vs. Production Safeguards

- `APP_ENV=development`
- `DEBUG=false` (recommended when running FastAPI with uvicorn or pytest)
- `AI_MOCK_MODE=true` and `GPU_PROVIDER=mock` (allows local UI/API lifecycle testing without a paid GPU pod; **AI Song Cover generation is fail-closed and never produces mock audio**)
- `STORAGE_BACKEND=local` (stores dev uploads under `storage_data/` which is gitignored)
- `COOKIE_SECURE=false` (required for `http://localhost` cookies)
- `REDIS_SSL_ENABLED=false` (local Redis on `127.0.0.1:6379` without TLS)
- `PYTHON_DATABASE_URL=postgresql+psycopg://postgres:postgres@127.0.0.1:5432/musickh_ai`
- `JAVA_DATABASE_JDBC_URL=jdbc:postgresql://127.0.0.1:5432/musickh_ai`

---

## 4. Running Services Locally

1. **Python FastAPI (`:8000`):**
   ```bash
   cd apps/api && DEBUG=false PYTHONPATH="$(pwd)/../.." .venv/bin/uvicorn app.main:app --reload --port 8000
   ```
2. **Next.js Frontend (`:3000`):**
   ```bash
   cd apps/web && npm run dev
   ```
3. **Verification Commands:**
   ```bash
   npm run api:test
   npm run java:test
   npm run packages:typecheck && npm run packages:test
   npm run web:lint && npm run web:typecheck
   ```

## 5. AI Song Cover local-development boundary

The local environment supports code, API, upload/analyze, authorization,
idempotency, queue, cancellation, health, heartbeat, and worker-contract
testing. It does not claim RVC or Demucs inference unless real local model
weights and the corresponding CPU-compatible runtimes are explicitly installed.

When `AI_MOCK_MODE=true` or `GPU_PROVIDER=mock`, the Song Cover API rejects job
creation with `503` and the worker refuses to process a Song Cover job. This is
intentional: no fake vocal separation, converted vocal, mixed song, preview, or
download is generated during development.

For a later Admin real-AI test, configure a reviewed authenticated RTX worker
through the server-side `GPU_WORKER_URL`/`RUNPOD_WORKER_URL` settings, verify
`/health` and `/ready`, and set `AI_MOCK_MODE=false` plus
`GPU_PROVIDER=runpod_pod` only in the approved test environment. No automatic
GPU startup is performed by local development.
