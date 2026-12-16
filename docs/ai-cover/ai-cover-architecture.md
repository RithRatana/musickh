# AI Cover Studio Architecture

Date: 2026-12-03  
Status: Design only; implementation not authorized

## Purpose and boundaries

AI Cover Studio converts an authorized source singer's vocals to an authorized
target Voice Model while preserving melody, pitch, timing, rhythm, and singing
expression as far as the evaluated pipeline allows. It is a singing workflow,
not speech cloning. VoxPocket/VoxCPM speech cloning remains a separate service.

Existing RVC, UVR/Demucs, ACE-Step, storage, and job components are reused; no
duplicate RVC or Demucs pipeline is proposed.

## Workflow topology

```text
Next.js Studio UI
  -> Java gateway/music-service/credit-service/ai-orchestrator
     - auth, ownership, consent, credits, job state, audit
     - durable dispatch, retry, timeout, cancellation, visibility
          |
          +--> Python separation boundary: existing UVR/Demucs adapter
          +--> Python conversion boundary: existing voice-conversion/RVC adapter
          +--> Python audio-processing boundary: cleanup/mix/export
          |
          +--> Redis/RabbitMQ queue + retry/DLQ
          +--> private Cloudflare R2 artifacts
```

Java owns the authoritative cover job. Python never creates business jobs,
debits credits, changes ownership, or writes Neon operational tables directly.

## Cover stages

1. Upload source audio to a private, user-scoped object key.
2. Validate size, container, codec, duration, channels, sample rate, clipping,
   silence, and content limits.
3. Confirm source-audio rights and target-voice authorization before charging
   or dispatching.
4. Run UVR/Demucs separation through the existing separation boundary.
5. Select an active target model authorized for the requesting user and the
   requested singing use.
6. Extract F0/pitch using the selected verified extractor, initially RMVPE where
   the existing RVC runtime supports it.
7. Convert vocals through the existing RVC adapter and approved model/index.
8. Apply optional bounded cleanup/normalization in audio-processing; do not
   silently alter pitch or timing.
9. Align and mix converted vocals with the original instrumental.
10. Validate output, store WAV/MP3 privately in R2, and create metadata.
11. Java settles credits, records progress/history/audit, and exposes preview or
    download only after ownership checks.

## Reused components

- `services/python/voice-conversion/`: internal FastAPI job boundary, RVC
  readiness, consent boundary, model capabilities, status, and cancellation.
- `apps/workers/rvc/`: existing remote RVC adapter and model conversion path.
- `apps/workers/separation/demucs_adapter.py`: existing remote UVR/Demucs
  separation boundary.
- `apps/api/app/services/storage.py`: private/local-R2 abstraction and signed
  access patterns.
- `ConversionJob`, `AudioStem`, `ProcessingEvent`, `VoiceModel`, and existing
  generated/uploaded file concepts as migration references only.
- Java AI orchestrator, credit ledger, internal service authentication, and
  external budget guard.

## Failure isolation

Each stage reports normalized state and metrics. A failed separation, conversion,
mix, upload, timeout, or cancellation must not produce a completed cover or
double-charge credits. Intermediate artifacts are private, short-lived, and
cleaned after terminal success/failure according to retention policy.
