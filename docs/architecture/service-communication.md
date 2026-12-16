# MusicKH AI — Service Communication Architecture

**Date:** 2026-12-03

## 1. Synchronous REST Communication (`contracts/openapi/`)

```text
Browser (public-web / studio-web / admin-web)
  │  Same-origin /api/v1/* (Next.js rewrite in local dev)
  ▼
API Gateway / Active Backend (:8080 Java Gateway or :8000 FastAPI upstream)
  │  X-Correlation-Id + Cookie/Bearer Auth + CSRF check
  ▼
Domain Services (Auth, User, Credits, Projects, Jobs, Library, Admin)
```

- **Low-latency operations only**: auth, profile, projects CRUD, library listing, credit balance queries, job submission (`202 Accepted`), and job status polling.
- **Never keep HTTP connections open** during long AI generation, vocal separation, or RVC voice conversion jobs.

## 2. Asynchronous Job & Event Communication (`contracts/events/` & `contracts/asyncapi/`)

```text
Java Business Backend (or active FastAPI)
  │  1. Validate auth, approval, input & reserve credits atomically
  │  2. Persist job record (PENDING) in Neon PostgreSQL
  │  3. Publish versioned job event (schemaVersion: "1.0", correlationId, idempotencyKey)
  ▼
Message Broker (Redis Streams / RQ in local dev; RabbitMQ in staging/prod)
  │  Retries + Exponential Backoff + Dead-Letter Queue (musickh.dlx.v1)
  ▼
Python AI Workers (music-generation, vocal-separation, voice-conversion, audio-enhancement, audio-processing)
  │  1. Download input via signed R2/local storage URL
  │  2. Execute GPU/FFmpeg task behind bounded concurrency semaphore
  │  3. Upload output to object storage & emit completion/failure event
  ▼
Business Backend updates job status, persists track metadata, or refunds credits on failure/cancellation
```

## 3. Security & Isolation Guarantees
- **Studio vs. Admin Auth Isolation**: Studio uses `kh_session`; Admin uses host-only `kh_admin_session` (`__Host-kh_admin_session` in HTTPS prod). Cross-cookie usage is rejected server-side (`401`/`307`).
- **Internal Service Auth**: Internal Java ↔ Python endpoints propagate `X-Correlation-Id` and enforce `X-Internal-Token` (or mTLS in production).
- **Storage Security**: Private object buckets (Local `./storage_data` in dev, Cloudflare R2 in prod) accessed exclusively via owner-verified signed URLs.
