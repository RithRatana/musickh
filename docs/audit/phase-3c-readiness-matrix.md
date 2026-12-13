# Phase 3C Readiness Matrix

**Verification date:** 2026-12-03

| Area | Status | Evidence / limitation |
|---|---|---|
| Redis connection and append-only persistence | REAL TEST PASSED | Isolated Redis 8.12 instance using `infrastructure/redis/redis.conf`; `PING` and `appendonly=yes` verified. |
| Redis Streams and durable state | REAL TEST PASSED | `XADD`, Redis hash state snapshots, a second transport instance recovering the job, and consumer groups verified. |
| Retry and acknowledgement | REAL TEST PASSED | Transient handler failure re-enqueued and then acknowledged; permanent failure routed to service DLQ. |
| Crash recovery | REAL TEST PASSED | Unacknowledged entry reclaimed with `XAUTOCLAIM`; production default idle threshold is 30 seconds. |
| Redis outage behavior | REAL TEST PASSED | Explicit `in-memory-fallback` and production fail-fast mode were both verified. |
| RabbitMQ definitions | REAL TEST PASSED | JSON parses; exchanges, durable queues, DLQs, and 12 bindings are present. |
| RabbitMQ Python transport | MOCK TEST PASSED | `aio-pika` transport implements persistent publish, consumer acknowledgement, retry republish, DLX rejection, reconnect, and graceful shutdown; 5 adapter/transport tests passed without a broker. |
| RabbitMQ operational broker | NOT CONFIGURED | No local Docker/RabbitMQ binaries; no live broker test performed. |
| Beta production transport | NOT CONFIGURED | RabbitMQ is the intended Contabo transport and the client is implemented, but a live broker and operational test are still required. |
| CPU FFmpeg processing | REAL TEST PASSED | Real generated WAV input completed through both CPU services; bounded async subprocess execution and output files verified. |
| Frontend lint | REAL TEST PASSED | `npm --prefix apps/web run lint` completed successfully. |
| Frontend Webpack production build | REAL TEST PASSED | `cd apps/web && npx next build --webpack` compiled and generated all 166 routes. |
| Frontend default Turbopack production build | BLOCKED | `npm --prefix apps/web run build` failed during Turbopack CSS processing while creating a process/binding a port; Webpack passed. |
| ACE-Step | NOT CONFIGURED | Adapter: `services/python/music-generation/app/adapters/engine_adapter.py`; requires `ACESTEP_MODEL_PATH`. No weights or inference test. |
| Demucs/UVR | NOT CONFIGURED | Adapter: `services/python/vocal-separation/app/adapters/engine_adapter.py`; requires `demucs` binary and `DEMUCS_MODEL_DIR`. No weights or inference test. |
| RVC v2 | NOT CONFIGURED | Adapter: `services/python/voice-conversion/app/adapters/engine_adapter.py`; requires `RVC_MODELS_DIR`. Legacy remote/mock adapters exist under `apps/workers/rvc/`. |
| Genuine cloned-voice TTS | NOT CONFIGURED | Coqui XTTS-compatible adapter, consent checks, language checks, lazy loading, and output validation are implemented; no model/runtime/real Khmer or English inference is available. |
| Lazy loading/resource limits | REAL TEST PASSED | All six Python services use single-model lazy registries; workers use bounded semaphores. No model weights were downloaded. |
| S3/R2 storage adapter | NOT CONFIGURED | Legacy FastAPI `R2StorageAdapter` uses boto3 and presigned URLs; credentials unavailable, so cloud operations were not tested. |
| Local storage ownership/signed access | REAL TEST PASSED | Local storage tests passed, including traversal rejection, signed URL verification, upload/read/delete, and R2 configuration fail-closed behavior. |
| Python internal authentication | REAL TEST PASSED | Six service suites verify fail-closed missing token and invalid-token behavior. |
| Legacy API ownership/IDOR/security | REAL TEST PASSED | Isolated PostgreSQL-backed selection completed 32 passed, 0 failed, including RBAC, account approval, ownership, IDOR, and private AI-job access checks. |
| Neon PostgreSQL | NOT CONFIGURED | Neon was not contacted. Verification used a disposable local PostgreSQL 16.16 cluster on `127.0.0.1:55432`, migrated to `0005_scoped_identities`; no production/Neon data was touched. |
| Beta deployment configuration | NOT CONFIGURED | Cloudflare/Contabo/Neon/R2/GPU topology documented; no public deployment performed. |

## Automated verification summary

- Python services: **30 passed, 0 failed**.
- Rabbit/TTS/storage adapter tests: **12 passed, 0 failed**.
- TypeScript packages: **14 passed, 0 failed**.
- TypeScript package typecheck: **REAL TEST PASSED**.
- Isolated PostgreSQL security/API selection: **REAL TEST PASSED — 32 passed, 0 failed**.
- RabbitMQ: **MOCK TEST PASSED for transport contract; NOT CONFIGURED for live broker**.

Phase 3D remains unstarted.
