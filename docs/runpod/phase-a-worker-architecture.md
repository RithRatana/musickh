# Phase A — RTX 5090 GPU Worker Architecture

Date: 2026-12-03  
Status: Preparation only; no RunPod resource or model weight was created.

## Decision

Prepare a separate `voxcpm-tts` worker boundary for VoxCPM2 TTS and future
consent-gated voice cloning. Keep RVC behind its existing voice-conversion
service and adapter boundary. Do not modify or repurpose the legacy
ACE-Step/RVC/Demucs Pod worker.

RunPod is an infrastructure provider, not a business-system owner. Java owns
authentication, authorization, consent, credits, billing, job state, retries,
cancellation, and history. Python performs inference and audio processing only.

## Proposed topology

```text
Next.js
  -> Java gateway/music-service/credit-service
     -> durable Redis/RabbitMQ job + DLQ
        -> provider-neutral GPUProvider adapter
           -> RunPod queue worker (VoxCPM2 TTS)
           -> RunPod Pod (benchmark/model preparation/training)
              -> separate Python FastAPI voxcpm-tts worker
                 -> private R2 artifact key
                 -> signed status/result event to Java
```

The worker receives a job reference and scoped artifact access. It does not
receive browser cookies, credit authority, or direct database write access.

## Separate service boundary

```text
services/python/voxcpm-tts/
  app/api/          # authenticated health/readiness/job endpoints
  app/adapters/     # VoxCPM2 runtime and future provider adapters
  app/core/         # settings, auth, limits, telemetry
  app/schemas/      # strict request/result contracts
  app/services/     # lifecycle, cleanup, R2 artifact handling
  tests/            # contract and CPU-safe validation tests
  Dockerfile
  requirements.txt
```

The service uses lazy model loading, bounded concurrency, explicit model
revision/checksum, temporary-file cleanup, and truthful readiness. Python
services remain stateless and make no operational database writes.

## API contract outline

All internal endpoints require TLS plus service authentication, correlation ID,
timestamp/nonce, request hash, and an idempotency key. No endpoint is public.

| Endpoint | Purpose | Required behavior |
|---|---|---|
| `GET /health` | Process health | No secrets; returns process/version only |
| `GET /ready` | Model/GPU readiness | Non-ready until CUDA, model revision, disk, and memory checks pass |
| `POST /internal/v1/jobs` | Submit TTS/clone job | Strict limits; returns `202` and worker job ID; duplicate idempotency returns original job |
| `GET /internal/v1/jobs/{id}` | Status | `queued/running/completed/failed/cancelled/model_not_configured` plus bounded progress |
| `POST /internal/v1/jobs/{id}/cancel` | Cancel | Authenticated, ownership delegated from Java, idempotent |
| `POST /internal/v1/jobs/{id}/retry` | Retry | Internal operator/orchestrator only; bounded attempts |

Job request fields should include `jobId`, `task`, `language`, `text` or a
consented reference artifact, `modelId`, `modelVersion`, `idempotencyKey`,
`correlationId`, `deadline`, and an output artifact destination. Cloning stays
disabled until consent and a real model test are approved.

## Lifecycle

1. Java validates user, policy, consent, limits, and credit reservation.
2. Java persists the job and publishes a durable message.
3. Provider adapter starts or routes to a worker; pending jobs remain queued.
4. Worker claims one idempotent job and reports progress/heartbeats.
5. Worker writes output to private R2 and returns metadata plus object key.
6. Java verifies the artifact, settles/refunds credits exactly once, and exposes
   a short-lived signed URL.
7. Timeout, cancellation, worker loss, or malformed output follows bounded
   retry rules; terminal failures go to the DLQ with redacted diagnostics.

## GPU lifecycle

The provider adapter must track pending, active, and terminal jobs separately.
It may start a worker when pending work exists, but may stop it only when there
are no pending or active jobs, after the idle timeout. Apply startup timeout,
maximum job runtime, maximum worker lifetime, concurrency cap, daily/monthly
spend breaker, orphan reconciliation, and provider-health gates.

The adapter must expose normalized operations (`submit`, `status`, `cancel`,
`health`, `start`, `stop`) so RunPod can later be replaced without changing
Java domain models or contracts.

## R2 boundary

R2 is the durable store for generated audio, source artifacts, and approved
model artifacts. GPU container disks are temporary only. Use object keys scoped
by job/user, private buckets, short-lived signed URLs, content-length/type
validation, lifecycle cleanup, and no public worker URLs.

## Observability

Record correlation ID, job ID, provider job ID, worker ID, model revision,
queue time, load time, inference time, GPU model, peak VRAM, output metadata,
attempt number, and terminal reason. Redact text, secrets, signed URLs, and
private storage paths from normal logs.
