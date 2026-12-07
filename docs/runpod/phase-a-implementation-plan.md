# Phase A — RTX 5090 Worker Implementation Plan

Date: 2026-12-03  
Status: Plan only; no implementation or deployment performed.

## Scope

Implement a new VoxCPM2 worker only. Do not modify the legacy ACE-Step/RVC/
Demucs worker, add frontend TTS integration, enable TTS, or change production
database/configuration.

## Work packages

### 1. Contract and ownership

- Add versioned OpenAPI/AsyncAPI contracts for internal TTS jobs and status.
- Define Java-owned job states, credit reservation/refund, ownership, and
  idempotency semantics.
- Define Python result metadata and provider-neutral failure codes.

### 2. Dedicated worker

- Add `services/python/voxcpm-tts` with FastAPI, strict Pydantic schemas,
  internal authentication, readiness, bounded semaphore, timeouts, cancellation,
  cleanup, and redacted telemetry.
- Pin Python and dependency hashes after a real compatibility build.
- Pin VoxCPM commit/model revision and verify artifact checksums.
- Keep model loading lazy and fail readiness when weights are unavailable.

### 3. Provider adapter

- Add a Java `GpuProvider` port and RunPod adapter outside domain models.
- Support queue submission, status polling/reconciliation, cancellation,
  retries, timeout, orphan cleanup, start/stop, and spending gates.
- Keep all RunPod API keys server-side and keep provider IDs out of frontend
  contracts.

### 4. Storage and lifecycle

- Use private R2 object keys and short-lived signed access.
- Never persist durable audio/model data on GPU container disks.
- Use outbox/inbox or equivalent idempotent events for worker completion.
- Verify output before credit settlement and expose no URL until authorized.

### 5. Verification

- CPU-safe contract tests and security tests first.
- Build the image without model weights in CI.
- After explicit resource approval, run one RTX 5090 non-production test with
  synthetic Khmer text only.
- Record driver, CUDA, PyTorch, model revision, peak VRAM, latency, output
  metadata, playback validation, repeat consistency, invalid input, timeout,
  cancellation, and restart recovery.

## Release gates

TTS stays disabled until all gates pass:

1. Worker image is reproducible and vulnerability-scanned.
2. `/ready` reports real CUDA/model readiness.
3. Real Khmer speech is playable and metadata is valid.
4. Security, ownership, idempotency, retry, timeout, cancellation, and R2 tests
   pass.
5. GPU cost and runtime limits are verified.
6. The Java orchestration path—not the worker—owns the final job result.

## Rollback

The worker is additive. Rollback is deleting the non-production endpoint/image
and removing the provider adapter route; existing legacy workers remain
untouched. No schema migration or production flag should be introduced in
Phase A.
