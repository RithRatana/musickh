# Unified API Contracts

**Status:** Proposed contract; not implemented or deployed.

## Public Java-owned API

- `POST /api/v1/studio/jobs` → `202 Accepted`; accepts `taskType`, input artifact references, model/profile reference, options, and idempotency key.
- `GET /api/v1/studio/jobs/{jobId}` → authorized status and progress.
- `POST /api/v1/studio/jobs/{jobId}/cancel` → cancellation request.
- `POST /api/v1/studio/jobs/{jobId}/retry` → policy-checked retry.
- `GET /api/v1/studio/jobs/{jobId}/artifacts` → short-lived authorized download/preview references.

Java validates ownership, consent, credits, availability, limits, and policy before dispatching.

## Internal Python contract

`GET /health`, `GET /ready`, `POST /internal/v1/jobs`, `GET /internal/v1/jobs/{jobId}`, and `POST /internal/v1/jobs/{jobId}/cancel`. Requests require TLS/private networking plus `X-Internal-Token` or mTLS, `X-Correlation-Id`, a signed/scoped artifact reference, schema version, deadline, and idempotency key. Workers return metadata and private artifact references, never credentials or public storage URLs.

## States and reliability

Canonical states: `queued`, `starting`, `separating`, `pitch_analysis`, `converting`, `processing`, `mixing`, `exporting`, `completed`, `failed`, `cancel_requested`, `cancelled`, `timed_out`, and `model_not_configured`.

Duplicate submissions return the original job. Retries are bounded and classified; credit settlement/refund occurs once in Java. Cancellation is cooperative, followed by forced cleanup at the deadline. Exhausted jobs enter a DLQ with an operator-visible reason. Error responses must be normalized and logs must redact secrets, tokens, and signed URLs.
