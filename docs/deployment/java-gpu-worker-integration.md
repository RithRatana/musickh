# Java to Canonical GPU Worker Integration

The canonical inference implementation remains `apps/workers/`: `gpu_server.py`,
`worker_runner.py`, the RVC and Demucs adapters, and the SoulX adapter. The Java
AI orchestrator now has an authenticated, bounded HTTP client for that worker
and an internal readiness endpoint:

`GET /api/v1/ai-orchestrator/gpu-worker/ready`

The client sends `X-Worker-Secret` and `X-Correlation-Id`, uses
`GPU_WORKER_URL` with `RUNPOD_WORKER_URL` fallback, fails closed when disabled
or the secret is missing, and applies connection/inference timeouts. It
supports the existing `/ready`, `/infer/separate`, `/infer/rvc`, and
`/infer/soulx-svc` contracts without exposing secrets to the frontend.

Required configuration:

```text
GPU_WORKER_ENABLED=false
GPU_WORKER_URL=
RUNPOD_WORKER_URL=http://localhost:8100
GPU_WORKER_SHARED_SECRET=
GPU_WORKER_CONNECT_TIMEOUT_MS=5000
GPU_WORKER_INFERENCE_TIMEOUT_MS=600000
```

The Java service currently has no conversion-job entity or RabbitMQ/Redis
consumer. Therefore this client is a service-to-worker boundary, not a claim
that the Java job queue migration is complete. The existing live job lifecycle
continues through `apps/api` and `apps/workers/worker_runner.py` until the
Java music/job service receives an approved queue consumer and persistence
mapping. No real GPU readiness or inference is implied by mocked contract
tests.

## Authoritative job lifecycle

- Database/model: `apps/api/app/models/all_models.py::ConversionJob`
- Queue: `apps/api/app/services/queue.py::JobQueueService` using Redis/RQ, with
  the explicit in-memory fallback used only by tests/local development.
- Credit debit/refund: `apps/api/app/services/credits.py`
- Submission, ownership, idempotency, retry and cancellation:
  `apps/api/app/api/v1/song_conversion.py`
- Worker dispatch and progress/storage/error handling:
  `apps/workers/worker_runner.py::run_full_song_conversion_job`

The resulting production flow remains:

```text
Frontend → apps/api authentication/authorization
         → ConversionJob + credit debit
         → Redis/RQ `rvc` queue (idempotent job ID)
         → apps/workers/worker_runner.py
         → Demucs / SoulX or RVC via authenticated GPU server
         → private storage + signed URLs + ConversionJob events/status
```

The Java AI orchestrator is intentionally an internal readiness/worker
contract service at this stage. It does not create jobs, debit credits, own
job state, consume the queue, or refund credits. This avoids a competing
queue, database, runner, or ledger.
