# MusicKH AI — Phase 3C Checkpoint

**Date:** 2026-12-03  
**Final status:** `PARTIAL` — Redis, CPU FFmpeg, and isolated PostgreSQL security verification are REAL TEST PASSED; RabbitMQ live infrastructure, R2, and model inference remain NOT CONFIGURED.

## Implemented

- Added explicit RabbitMQ queue/exchange bindings for generation, separation, voice conversion, enhancement, processing, notifications, and their DLQs.
- Added `services/python/common/redis_transport.py`: Redis Streams enqueueing, persistent Redis job snapshots, idempotent service-owned records, and an explicit in-memory fallback when Redis is unavailable.
- Added `services/python/common/stream_worker.py`: consumer-group processing with cancellation checks, bounded retries, and DLQ routing.
- Added abandoned-delivery reclamation with `XAUTOCLAIM` after a configurable idle threshold.
- Added `ALLOW_IN_MEMORY_FALLBACK=false` fail-fast mode for Beta/production so Redis outages cannot silently become non-durable job processing.
- Added `services/python/common/rabbitmq_transport.py`: optional `aio-pika` AMQP transport with persistent publishing, acknowledgements, bounded retries, DLX rejection, reconnect, and graceful shutdown.
- Added authorized RVC request validation and a remote GPU adapter boundary in `services/python/voice-conversion/app/adapters/rvc_adapter.py`.
- Added a separate Coqui XTTS-compatible cloned-voice TTS adapter boundary in `services/python/voice-conversion/app/adapters/tts_adapter.py`; it never treats RVC as TTS and never downloads weights.
- Added fail-closed R2 configuration and object-key validation to the legacy storage adapter.
- Wired all five task services to publish versioned async events and read persistent job state when available.
- Wired `audio-processing` and `audio-enhancement` to execute real FFmpeg subprocesses asynchronously with `asyncio.Semaphore` concurrency limits, timeout handling, input path validation, and local output URIs.
- Preserved the existing HTTP `202` job contract, correlation IDs, idempotency behavior, cancellation endpoint, and fail-closed internal authentication.

## Verification

- Real Redis 8.12 append-only instance test passed: connection, persistence, Streams, consumer groups, acknowledgement, transient retry, DLQ routing, cancellation, and abandoned-message recovery.
- Redis-unavailable behavior passed and explicitly reported `in-memory-fallback`.
- Six Python service suites passed: **30 passed** using the existing `apps/api/.venv` Python 3.11 environment.
- TypeScript package tests passed: **14 passed**; package typecheck passed.
- Isolated PostgreSQL 16.16 integration: **REAL TEST PASSED**. A disposable cluster on `127.0.0.1:55432` was migrated to `0005_scoped_identities`; the selected RBAC, account approval, ownership, IDOR, and private-job suites completed **32 passed, 0 failed**. The cluster was stopped and removed after testing; no Neon or production database was used.
- Real local FFmpeg processing and enhancement jobs completed successfully with generated WAV input.
- RabbitMQ definitions parse as JSON and contain 12 explicit bindings, but no RabbitMQ broker/client integration test passed because `docker`, `rabbitmq-server`, and `rabbitmqctl` are unavailable.
- RabbitMQ transport contract tests: **MOCK TEST PASSED** (5 tests) without a broker; live RabbitMQ is **NOT CONFIGURED**.
- RVC/TTS adapter validation tests passed; actual RVC and cloned-voice TTS inference are **NOT CONFIGURED** because no approved model/runtime/worker is available.
- Java Maven reactor: **REAL TEST PASSED** (25 tests passed, 0 failed).
- Frontend lint: **REAL TEST PASSED**. Frontend default production build: **BLOCKED** by Turbopack process-port permission failure in the execution environment, including an elevated retry.
- Frontend Webpack production build: **REAL TEST PASSED** (`cd apps/web && npx next build --webpack`, 166 routes generated). This isolates the default build failure to the Turbopack process/port environment path rather than application compilation.

## Not configured / blocked

- `rabbitmq-server`: **NOT CONFIGURED** locally. Python RabbitMQ transport is implemented and mock-tested; definitions and bindings are ready for a real broker test.
- Redis Streams are verified locally when Redis is running. The HTTP services still use the explicit in-memory fallback when Redis is unavailable; that fallback is not durable and is not acceptable as Beta production transport.
- ACE-Step, Demucs/UVR, and RVC model weights / GPU worker endpoints: **NOT CONFIGURED**. Adapter boundaries and truthful readiness checks exist, but no inference is claimed.
- Genuine cloned-voice TTS: **NOT CONFIGURED**. A Coqui XTTS-compatible adapter boundary exists, but no TTS model/runtime or real Khmer/English inference is available.
- S3/R2 credentials: **NOT CONFIGURED**. The execution boundary rejects `s3://` inputs with an explicit configuration error; local FFmpeg jobs use validated local file paths and `file://` outputs. No credentials were added or exposed.
- Docker and paid external services remain outside Phase 3C and were not enabled.

Phase 3D was not started.

See the detailed [readiness matrix](./phase-3c-readiness-matrix.md), [security findings](./phase-3c-security-findings.md), and [Beta deployment guide](./phase-3c-deployment-guide.md).

## Final blockers and resolution commands

### P0 — Voice inference models and runtime

Status: **NOT CONFIGURED**. Exact modules: `services/python/voice-conversion/app/adapters/rvc_adapter.py` and `services/python/voice-conversion/app/adapters/tts_adapter.py`. The adapters exist, but no approved weights, worker, TTS runtime, or real Khmer/English inference evidence exists.

Prerequisites: consented reference audio, authorized RVC model or authenticated GPU worker, approved cloned-voice TTS model/runtime, and GPU budget approval.

Resolution commands after authorization:

```bash
export RVC_MODELS_DIR=/secure/models/rvc
export GPU_WORKER_URL=https://internal-gpu-worker.example
export GPU_WORKER_SHARED_SECRET=<secret>
export TTS_MODEL_PATH=/secure/models/xtts
export TTS_SUPPORTED_LANGUAGES=km,en
PYTHONPATH=services/python:services/python/voice-conversion \
  apps/api/.venv/bin/python -m pytest -q services/python/voice-conversion/tests
```

Then run separate real Khmer and English RVC/TTS inference jobs and record outputs. Do not mark inference operational from adapter tests.

### P1 — RabbitMQ live integration

Status: **NOT CONFIGURED**. Exact modules: `services/python/common/rabbitmq_transport.py`, `infrastructure/message-broker/rabbitmq-definitions.json`, and `infrastructure/message-broker/rabbitmq.conf`. Transport and definitions are implemented; no local broker or `aio-pika` installation is available in the active environment.

Prerequisites: Docker or RabbitMQ server, `aio-pika`, credentials, and a reachable AMQP URL.

Resolution commands:

```bash
python3 -m venv .venv-phase3c
.venv-phase3c/bin/pip install -r services/python/voice-conversion/requirements.txt
docker compose -f infrastructure/docker-compose/docker-compose.local.yml up -d rabbitmq
QUEUE_BACKEND=rabbitmq RABBITMQ_URL=amqp://musickh:musickh_dev@127.0.0.1:5672/ \
  PYTHONPATH=services/python .venv-phase3c/bin/python -m pytest -q services/python/common/tests
```

A live test must publish a persistent event, consume it, acknowledge success, retry a transient failure, and verify only exhausted delivery reaches the DLQ.

### P1 — PostgreSQL security integration

Status: **REAL TEST PASSED** against an isolated local PostgreSQL 16.16 cluster. Exact verification modules: `tests/security/` and the selected `tests/api/` suites. Alembic reached `0005_scoped_identities`; 32 tests passed. This does not verify Neon connectivity or production data, which remain untested by design.

Prerequisites: disposable PostgreSQL instance with the existing schema/migrations loaded. Do not use a production database for tests.

Resolution commands:

```bash
# Use a disposable local PostgreSQL instance on an isolated port.
DATABASE_URL=postgresql+psycopg://<local-user>@127.0.0.1:55432/musickh_test \
  DEBUG=false APP_ENV=test PYTHONPATH=.:services/python:apps/api \
  apps/api/.venv/bin/python -m pytest -q tests/security \
  tests/api/test_admin_console.py tests/api/test_storage_queue_gpu.py \
  tests/api/test_admin_account_center.py
```

The database must be stopped or isolated after testing; no reset or destructive migration is authorized.

### P1 — Cloudflare R2 live verification

Status: **NOT CONFIGURED**. Exact module: `apps/api/app/services/storage.py`. The boto3 adapter and presigned URL paths exist, but no credentials or private bucket were available.

Prerequisites: private R2 bucket, server-side access key, endpoint, and test-only object namespace.

Resolution commands after credentials are provisioned:

```bash
STORAGE_BACKEND=r2 R2_ACCOUNT_ID=<id> R2_ACCESS_KEY_ID=<key> \
R2_SECRET_ACCESS_KEY=<secret> R2_BUCKET_NAME=<bucket> \
R2_ENDPOINT_URL=https://<id>.r2.cloudflarestorage.com \
  DEBUG=false APP_ENV=test PYTHONPATH=apps/api:. \
  apps/api/.venv/bin/python -m pytest -q tests/api/test_storage_queue_gpu.py
```

That test must be extended or run with a dedicated R2 integration case covering upload, ownership-checked download, deletion, and cleanup. Credentials must never enter the repository.

### P2 — Default Turbopack build path

Status: **BLOCKED** for this execution environment; **REAL TEST PASSED** through Webpack. Exact module boundary: `apps/web/next.config.ts` plus Next/Turbopack build tooling. `next build` failed inside Turbopack while creating a process/binding a port during CSS processing; Webpack compiled and generated all 166 routes.

Resolution command for environments with working Turbopack process permissions:

```bash
cd apps/web
npm run build
```

The repository code is not the identified cause of the current build failure. `npx next build --webpack` is the verified build path in this environment.
