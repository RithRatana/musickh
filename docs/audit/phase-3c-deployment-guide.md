# Phase 3C Beta Deployment Guide

This is a preparation guide only. No deployment was performed.

## Intended Beta topology

- Cloudflare Pages/Workers: `apps/web` only; no JVM or GPU inference in Workers.
- Contabo VPS: Java services, CPU Python services, RabbitMQ, Redis, Caddy, and monitoring on private/internal bindings.
- Neon PostgreSQL Free: existing database, preserving all tables and data; no reset or destructive migration.
- On-demand GPU provider: ACE-Step, Demucs/UVR, and RVC only when explicitly enabled and budget-approved.
- R2: private media bucket with presigned URLs; credentials remain server-side.

## Transport decision

RabbitMQ is the intended Beta production transport because the repository defines AMQP exchanges, durable queues, bindings, TTL/DLQ policies in `infrastructure/message-broker/rabbitmq-definitions.json`. The Python `aio-pika` transport is implemented with persistent publishing, consumer acknowledgement, bounded retry republishing, DLX rejection, reconnect, and graceful shutdown. A live broker remains NOT CONFIGURED and requires a real integration test before exposure.

Redis Streams is the verified local/CPU transport. It requires append-only persistence and an operational Redis instance. The in-memory fallback is for tests/degraded local development only; set `ALLOW_IN_MEMORY_FALLBACK=false` for Beta so Redis failure is fail-fast.

## Required configuration

Set secrets only in the Contabo secret store or environment, never in the frontend:

```text
REDIS_URL=redis://:<password>@127.0.0.1:6379/0
ALLOW_IN_MEMORY_FALLBACK=false
INTERNAL_SERVICE_TOKEN=<generated secret>
DATABASE_URL=<existing Neon URL with sslmode=require>
STORAGE_BACKEND=r2
R2_ACCOUNT_ID=<account id>
R2_ACCESS_KEY_ID=<server-side key>
R2_SECRET_ACCESS_KEY=<server-side secret>
R2_BUCKET_NAME=<private bucket>
R2_ENDPOINT_URL=https://<account>.r2.cloudflarestorage.com
```

GPU services additionally require their model paths or approved remote worker configuration. Do not download weights automatically.

Voice P0 configuration is split deliberately:

- RVC audio-to-audio requires an authorized model path or authenticated GPU worker, source audio, and explicit owner consent.
- Cloned-voice TTS requires `TTS_MODEL_PATH`, an approved Coqui XTTS-compatible runtime, a consented reference recording, and a model-supported language. Khmer and English each require separate real inference verification; neither is claimed from adapter tests alone.
- RVC must never be presented as cloned-voice TTS.

## Budget target

The target remains below **$10/month additional operating cost**, excluding the already-paid Contabo VPS:

- Cloudflare frontend: free-tier target.
- Neon PostgreSQL Free: free-tier target.
- Redis/RabbitMQ: colocated on existing Contabo VPS.
- R2: no activation claim; use only within approved free allowance.
- GPU: disabled by default; on-demand use requires explicit approval and a spending cap.

## Pre-exposure checklist

- Configure private firewall rules; expose only Cloudflare/Caddy public ingress.
- Generate internal tokens and verify service-to-service auth.
- Load RabbitMQ definitions into a real broker and run publish/consume/DLQ tests.
- Disable memory fallback for Beta.
- Run PostgreSQL-backed security and ownership tests against a disposable/non-production database connection. Local verification is complete (32 passed); Neon remains unconfigured and must not be used for destructive test migrations.
- Configure private R2 and test upload/download/delete with real credentials.
- Enable GPU services only after real ACE-Step/Demucs/RVC inference tests.

No production deployment, public exposure, paid GPU call, or Phase 3D work is authorized by this report.
