# MusicKH AI RunPod GPU Integration Plan

Date: 2026-12-03
Status: Audit and plan only — no RunPod resources created and no production configuration changed.

## Executive decision

Use RunPod as the first GPU provider behind a provider-neutral worker contract.
Use queue-based RunPod Serverless for user-facing inference once the VoxCPM2
worker is production-tested. Use dedicated RunPod Pods for model preparation,
training/fine-tuning, debugging, and any workload that needs a warm, stateful
CUDA environment for a long period.

This is a deployment recommendation, not an integration claim.

## Current implementation audit

### Already present

- `apps/api/app/services/gpu_manager.py` has a `RunPodPodAdapter` that can
  health-check a worker, provision a Pod through RunPod GraphQL, enforce a local
  daily spend limit, poll startup, and terminate an idle Pod.
- `apps/api/app/core/config.py` already defines RunPod, GPU-worker, R2, Redis,
  concurrency, startup-timeout, idle-shutdown, and daily-spend settings.
- `apps/workers/worker_runner.py` routes non-mock work to remote GPU adapters
  and uploads generated output through the existing storage abstraction.
- `apps/api/app/services/storage.py` has a private Cloudflare R2 S3 adapter with
  presigned upload/download URLs.
- `apps/web/src/lib/platform/ai-runpod.ts` has a server-side-only health and
  dispatch boundary with idempotency and shared-secret headers.
- The architecture documents RunPod as an independent Python GPU host and
  prohibits moving Java or GPU services into Cloudflare Workers.

### Gaps and risks

- The default runtime is `AI_MOCK_MODE=True`, `GPU_PROVIDER=mock`, local storage,
  and a localhost worker URL. Production validation rejects these settings, but
  no real RunPod environment is configured in this checkout.
- The Pod adapter uses a GraphQL control-plane call and a fixed HTTP worker URL;
  it is not a replaceable provider interface for Serverless queue jobs.
- There is no VoxCPM2 container, dependency lock, model artifact, Khmer
  acceptance test, or GPU memory/latency benchmark.
- There is no RunPod Serverless endpoint adapter, webhook/status reconciliation,
  or provider-neutral external-job state machine.
- Java is the target authoritative business backend, but the active end-to-end
  voice job path still contains legacy FastAPI/RQ orchestration. A RunPod worker
  must not become the owner of users, credits, billing, or job truth.
- R2 support exists, but generated audio must be verified to use R2 in the
  target environment; GPU-local disk may be temporary only.

## Workload placement

| Workload | Recommended RunPod mode | Reason | Initial GPU direction |
|---|---|---|---|
| VoxCPM2 Khmer TTS | Queue-based Serverless | Asynchronous, bursty, bounded inference; scales to zero | Start benchmark on 24 GB RTX 4090; keep 48 GB A40/L40 fallback until real peak VRAM is measured |
| RVC conversion | Queue-based Serverless | Independent conversion jobs with bounded inputs | 24 GB class initially; validate model/index VRAM and concurrency |
| Voice training/fine-tuning | Dedicated Pod | Long-running, stateful, checkpointed, operator-controlled | 48 GB class first; use larger GPU only when measured requirements demand it |
| Model download/build/benchmark | Dedicated Pod | Warm filesystem, repeatable CUDA environment, controlled access | Same GPU class as target inference, with attached model cache |
| FFmpeg/audio validation | CPU worker or existing Python service | Does not require GPU | Keep off GPU to reduce billable seconds |

The 2B VoxCPM2 model's published software requirements are Python 3.10–3.12,
PyTorch 2.5+, and CUDA 12+. Its upstream documentation reports an RTX 4090
real-time benchmark, but MusicKH AI must measure its own Khmer workload before
setting concurrency or declaring 24 GB sufficient. See the
[official VoxCPM repository](https://github.com/OpenBMB/VoxCPM).

## Target deployment architecture

```text
Next.js
  -> Java API Gateway / music-service
     - auth/RBAC, validation, credits, billing, idempotency
     - TTS job and history ownership
     - publishes TTS request event
     - reconciles status, retries, timeout, cancellation, refunds
          |
          v
     Redis/RabbitMQ durable queue + DLQ
          |
          v
     Provider adapter (RunPod now; another provider later)
          |
          +--> RunPod Serverless queue endpoint: VoxCPM2/RVC inference
          +--> RunPod Pod: training, benchmarks, model preparation
          |
          v
     Python FastAPI worker boundary
     - internal auth, schema validation, lazy model loading
     - inference/audio processing only; no business DB writes
          |
          +--> Cloudflare R2 private bucket (audio/model artifacts)
          +--> status/progress event back to Java
```

RunPod should receive a short-lived job reference and scoped artifact access,
not user session cookies or authority to debit credits. The worker returns
status and an R2 object key; Java records the authoritative result and issues
the user-facing signed URL.

## Provider-neutral contract

Add a `GpuProvider` port in the Java orchestrator/business layer with operations
equivalent to:

- `submit(job, artifactRefs, idempotencyKey)` → external job ID
- `getStatus(externalJobId)` → normalized queued/running/succeeded/failed/cancelled
- `cancel(externalJobId)`
- `health()` and capacity metadata

Keep RunPod API calls in a RunPod adapter. Do not put RunPod SDK types in domain
models or the frontend. Normalize provider errors, retryability, queue time,
GPU time, worker ID, and model version into the existing job/event schema.

For Serverless, use queue-based `/run` plus `/status`, not a long-lived user
HTTP request. RunPod documents queue-based endpoints as asynchronous with
automatic failure retries; load-balancing endpoints are intended for real-time
traffic and do not provide the same retry behavior. See the
[RunPod Serverless endpoint documentation](https://github.com/runpod/docs/blob/main/serverless/endpoints/overview.mdx).

## Security design

- Keep `RUNPOD_API_KEY` only in the approved server-side secret store/root
  production environment; never expose it through Next.js, browser bundles,
  logs, health responses, or Python job payloads.
- Java authenticates users and calls the provider adapter. Python workers
  accept only authenticated internal requests using mTLS or rotated HMAC
  headers containing timestamp, nonce, correlation ID, and request hash.
- Use least-privilege RunPod credentials and separate development/staging/
  production projects or keys. Do not reuse a personal key in CI.
- Pass R2 object references, not public URLs. Use short-lived presigned URLs or
  scoped service credentials, private buckets, server-side content-type and
  size validation, and lifecycle cleanup for failed/intermediate artifacts.
- Never place user audio or voice models on a Pod container disk as durable
  storage. Remove temporary files after completion and encrypt sensitive
  metadata at rest where supported.
- Enforce ownership, role checks, consent, input limits, credit reservation,
  quota, cancellation authorization, and idempotency in Java before dispatch.
- Verify callback signatures and correlation IDs; ignore duplicate or stale
  status events; use an outbox/inbox pattern for reliable event delivery.

## Reliability and lifecycle

1. Java validates the request, reserves credits, creates a durable job, and
   publishes an idempotent dispatch message.
2. The provider adapter submits to RunPod and stores the external ID.
3. A reconciler consumes status/poll results and writes normalized progress.
4. The worker writes output to R2, emits completion metadata, and exits.
5. Java verifies the artifact, settles credits, publishes history, and creates
   a short-lived download URL.
6. Timeout, cancellation, worker loss, malformed output, or R2 failure moves
   the job through a bounded retry policy. Non-retryable failures refund the
   reservation exactly once and enter the DLQ with operator diagnostics.

Required controls include per-job deadline, heartbeat/stale-worker detection,
maximum attempts, exponential backoff, cancellation propagation, idempotent
artifact keys, and provider health gates that prevent dispatch when the model
or worker is not ready.

## Persistent storage

Cloudflare R2 remains the system of record for generated audio, source uploads,
model artifacts, and checkpoints. RunPod network/volume storage may cache model
weights for Pods, but it must not replace R2 or be treated as the only copy.
R2 currently has no internet egress charge; storage and Class A/B operations
remain billable, so object lifecycle rules and cleanup are required. See
[Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing/).

Suggested key partitioning:

```text
users/{user_id}/voice-input/{job_id}/...
users/{user_id}/voice-output/{job_id}/...
models/{engine}/{model_version}/...
jobs/{job_id}/intermediate/...
```

## Scaling and cost controls

- Start Serverless at `minWorkers=0` for development/staging and a small capped
  `maxWorkers` in production; add warm workers only after latency data proves
  cold starts unacceptable.
- Set queue-delay, execution timeout, maximum input length, and maximum audio
  duration limits in Java and the worker.
- Restrict GPU pools and regions; use Secure Cloud for production data and test
  Community Cloud only for non-sensitive benchmarking if approved.
- Keep training on explicit Pods with operator-approved start/stop windows and
  spend alerts. Never let an API request create an unbounded training Pod.
- Track provider cost by job ID, GPU seconds, retries, model version, and user;
  enforce daily/monthly budget breakers before dispatch.
- Shut down idle Pods and reconcile orphaned Pods. Treat RunPod network-volume
  charges as continuing while Pods are stopped; use R2 for durable artifacts.
- Current RunPod pricing is variable. The provider's December 1, 2026 pricing
  page lists indicative Secure Cloud rates of $0.89/hr for a Pod RTX 4090 and
  $0.59/hr for a Pod A40; Serverless lists $1.34/hr for 24 GB 4090 and $1.22/hr
  for 48 GB A40. Confirm live console pricing and availability before any paid
  test. See [RunPod pricing](https://www.runpod.io/pricing).

## Implementation phases

1. **Contract and readiness:** Java-owned TTS job schema, provider port,
   AsyncAPI/OpenAPI updates, status/event normalization, and readiness gates.
2. **Worker image:** pinned VoxCPM2 runtime, CUDA compatibility, model checksum,
   lazy loading, health/readiness endpoints, real Khmer smoke test, and R2
   artifact adapter.
3. **RunPod staging:** one approved Serverless endpoint for TTS, one temporary
   Pod for benchmarks/training tooling, internal authentication, bounded
   concurrency, and cost alerts.
4. **End-to-end verification:** auth/IDOR, credits/refunds, retries, timeout,
   cancellation, R2 privacy, Khmer quality, output integrity, and failure
   recovery tests.
5. **Production readiness:** independent review of model license, data consent,
   abuse controls, observability, backup/restore, budget breakers, and a
   provider migration drill using a second adapter.

## Audit conclusion

RunPod is architecturally suitable, and the existing repository has useful
partial seams, but integration is not complete or production-ready. No RunPod
API calls, Pods, Serverless endpoints, paid resources, credentials, or
environment values were changed during this audit.
