# Phase 2 Unified Architecture

**Status:** Read-only audit and design; no implementation approval. **Date:** 2026-12-03

## Decision

Java Spring Boot remains the sole authority for identity, authorization, consent, credits, billing, job lifecycle, retries, cancellation, policy, and worker dispatch. Next.js submits and observes jobs. Python performs inference and audio processing only; it must not own business state or write application tables.

The shared platform has separate task pipelines:

- `speech_clone`: future isolated VoxPocket/VoxCPM-compatible service.
- `singing_cover`: existing RVC conversion path.
- `vocal_separate`: existing UVR/Demucs path.
- `audio_clean`, `mix`, and `export`: reusable processing stages.
- ACE-Step remains unchanged.

The target flow is `Next.js -> Java -> queue/provider-neutral GPU worker -> Python service -> private R2`, with status events returned through Java. A job has one authoritative ID and an idempotency key. GPU workers are replaceable and never become a second orchestrator.

## Migration

The existing FastAPI compatibility/RQ flow remains during a controlled strangler migration. New unified jobs are created and authorized by Java first. Legacy routes must be explicitly marked compatibility-only and retired only after parity tests, reconciliation, and rollback evidence.

## Non-goals

This phase does not enable speech cloning, change RVC/Demucs, provision GPUs, download models, or alter schemas, credentials, or production infrastructure.
