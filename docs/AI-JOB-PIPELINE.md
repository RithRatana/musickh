# MusicKH AI — Asynchronous AI Job Pipeline

## 1. Core Architectural Rule

**Heavy AI inference (music generation, RVC voice conversion, Demucs vocal separation, audio mastering) MUST NEVER execute inside Cloudflare HTTP request handlers.**

All AI tasks follow a durable, idempotent asynchronous pipeline:

```
Studio UI (studio.musickh.com)
   │  1. POST /api/v1/jobs (or /song-conversion, /audio-dsp)
   ▼
FastAPI Backend (api.musickh.com)
   │  2. Validate auth, credits, input MIME/size, & idempotency key
   │  3. Persist Job (status="queued") in Neon PostgreSQL
   │  4. Enqueue lightweight AIJobMessage -> Cloudflare Queue (musickh-ai-jobs)
   │  5. Return HTTP 202 / job_id immediately (< 150ms)
   ▼
Cloudflare Queue Consumer (musickh-ai-queue-consumer)
   │  6. Fetch current job state via JobRepository (skip if cancelled/completed)
   │  7. Dispatch job to RunPod GPU Worker via RunPodAIProvider
   │  8. Retry with backoff on transient errors; route exhausted jobs to DLQ
   ▼
RunPod GPU Worker (RTX 4090 / A10G)
   │  9. Download input audio via short-lived signed R2 URL
   │ 10. Run inference (Music Gen / RVC / Demucs / DSP)
   │ 11. Upload output audio to private R2 (users/{userId}/...)
   │ 12. Send HMAC-SHA256 signed completion callback to FastAPI
   ▼
FastAPI Backend
   │ 13. Verify webhook signature (`verify_webhook_signature`)
   │ 14. Mark Job "completed", attach private R2 object keys, emit audit record
   ▼
Studio UI polls status & streams via ownership-checked signed R2 URL
```

## 2. Supported Job Kinds (`apps/web/src/lib/platform/types.ts`)

- `music_generation` — Text/lyrics-to-song AI music generation
- `song_voice_conversion` — Full-song RVC singing voice conversion
- `vocal_separation` — Demucs stem separation (vocals + instrumental)
- `audio_enhancement` — Mastering, denoising, loudness normalization
- `audio_edit` — Trim, pitch/tempo, export processing

## 3. Reliability & Cost Guardrails

- **Idempotency:** Every `AIJobMessage` carries an `idempotencyKey`; duplicate deliveries do not double-charge credits or re-run completed jobs.
- **Cancellation Check:** Before dispatching to RunPod, `processQueuedJobMessage()` checks `JobRepository.getJobById()` and immediately acknowledges cancelled jobs without incurring GPU cost.
- **Dead Letter Queue (DLQ):** `wrangler.queue.jsonc` configures `max_retries: 3`, `max_batch_size: 2`, and `dead_letter_queue: "musickh-ai-jobs-dlq"` for post-mortem inspection.
- **RunPod Budget Protection:** `GPU_MAX_CONCURRENT_JOBS=2`, `GPU_IDLE_SHUTDOWN_SECONDS=600`, and `GPU_DAILY_SPEND_LIMIT_USD=25.00` protect Phase 1 trial spend.
