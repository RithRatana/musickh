# Phase 3C Security & Reliability Findings

**Verification date:** 2026-12-03

| Finding | Status | Evidence / action |
|---|---|---|
| Internal Python service authentication | REAL TEST PASSED | `X-Internal-Token` uses constant-time comparison and returns 503 when configuration is absent; all six service suites verify this. |
| Secret exposure | REAL TEST PASSED | No credentials were added; expected tokens are never returned in auth errors. |
| Job idempotency | REAL TEST PASSED | In-process idempotency plus Redis service-owned idempotency keys; Redis key collision was found by integration testing and fixed by separating `jobs:state` from the Stream key. |
| Durable job state | REAL TEST PASSED | Redis hash snapshots survive transport re-instantiation when Redis is available. |
| Retry/DLQ exhaustion | REAL TEST PASSED | Redis consumer test verifies retry then DLQ after max attempts. |
| Abandoned message recovery | REAL TEST PASSED | Consumer uses `XAUTOCLAIM`; default claim idle is 30 seconds. |
| Cancellation | REAL TEST PASSED | Cancelled records are persisted and consumers skip cancelled records. In-flight FFmpeg process cancellation is not force-killed by the HTTP cancel endpoint. |
| Redis outage fallback | REAL TEST PASSED | Fallback is explicit for local development and can be disabled with `ALLOW_IN_MEMORY_FALLBACK=false`; Beta configuration requires fail-fast behavior. |
| File path safety | REAL TEST PASSED | Local input resolution rejects missing files and `s3://` without configured storage; storage adapters reject traversal. |
| FFmpeg execution | REAL TEST PASSED | Uses argument arrays, no shell execution, semaphore limits, timeout, and non-zero exit handling. |
| Object ownership/IDOR | REAL TEST PASSED | Isolated PostgreSQL 16.16 test database completed the selected RBAC, account approval, ownership, IDOR, and private-job checks: 32 passed, 0 failed. Neon/production access was not used. |
| S3/R2 private access | NOT CONFIGURED | boto3 R2 adapter uses private bucket operations and presigned URLs; no cloud credential or live bucket test was available. |
| GPU model authorization | MOCK TEST PASSED | Legacy RVC routes require active authorized voice models and explicit authorization; new Python services require internal auth and adapter-level consent, but no GPU inference was available. |
| TTS/voice cloning claims | REAL TEST PASSED | No inference claim is made. RVC conversion and cloned-voice TTS are separate adapters; TTS remains unconfigured. |
| Resource exhaustion | REAL TEST PASSED | Lazy registry maximum is one loaded model; worker concurrency is bounded; FFmpeg job timeouts are configurable. |
| Database preservation | REAL TEST PASSED | Only a disposable local cluster was initialized and migrated to `0005_scoped_identities`; it was stopped and removed afterward. No Neon/production reset, destructive migration, or data mutation was run. |

Open risks for Beta:

1. RabbitMQ transport is implemented and mock-tested, but requires a live broker test.
2. R2 operations require real credentials and a private test bucket.
3. In-flight subprocess cancellation needs a dedicated worker cancellation mechanism before claiming full cancellation semantics.
4. Neon connectivity and production-database verification remain intentionally unconfigured; local disposable PostgreSQL verification is complete.
5. TTS requires an approved model/runtime and real Khmer and English inference tests.
