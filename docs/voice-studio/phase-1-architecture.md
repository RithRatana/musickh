# Voice Studio Phase 1 Architecture

Date: 2026-12-03  
Status: Design only; not implemented

## Goals and boundaries

Phase 1 designs an authorized-speaker voice-cloning foundation with speaker
identity as the primary quality objective. Speech cloning and singing voice
conversion are separate pipelines with separate model contracts, artifacts,
metrics, and failure domains.

VoxPocket Khmer v5 is the primary speech-cloning candidate. The current model
card identifies a VoxPocket Khmer model built on VoxCPM 1.5, with reference
audio cloning and Khmer-first behavior. It is a candidate, not a verified
MusicKH engine. RVC remains the first singing-conversion candidate. UVR/Demucs
remains a separate vocal-separation service. Existing ACE-Step integration is
unchanged.

## Logical topology

```text
Next.js Voice Studio
  -> Java gateway/music-service/credit-service/ai-orchestrator
     - auth, RBAC, consent, ownership, credits, job state, audit
     - durable job/event publication and provider dispatch
          |
          +--> Python speech-cloning service (future isolated service)
          |       VoxPocket/VoxCPM inference, reference validation, metrics
          |
          +--> Python voice-conversion service (existing)
          |       RVC inference and authorized singing conversion
          |
          +--> Python separation service (existing boundary)
                  UVR/Demucs vocal/instrumental separation
          |
          +--> private Cloudflare R2 artifacts
          +--> Redis/RabbitMQ coordination and DLQ
```

Java remains the only business/job authority. Python services are stateless
compute boundaries and do not write Neon operational tables directly.

## Isolated speech-cloning service

The future service should follow the existing Python layout without changing
`services/python/voice-conversion/`:

```text
services/python/voice-cloning/
  app/api/          # health, readiness, internal job endpoints
  app/adapters/     # VoxPocket/VoxCPM model adapter
  app/core/         # auth, limits, telemetry, model settings
  app/schemas/      # versioned request/result schemas
  app/services/     # reference validation, cleanup, artifact handling
  tests/
```

It must use lazy model loading, bounded concurrency, explicit model/version
checksums, temporary workspaces, strict request limits, and truthful readiness.
It must never accept an arbitrary model path or reference object from a browser.

## Speech pipeline

1. Java verifies account, role, consent, voice ownership, quota, and credits.
2. User uploads a reference recording through an authorized private-storage
   flow; metadata and consent evidence are recorded by the business layer.
3. Audio validation checks duration, sample rate, channels, codec, clipping,
   loudness, silence, noise, speech activity, and transcript alignment.
4. Java creates a speech-cloning job and dispatches an immutable reference to
   the Python service.
5. Python loads the approved VoxPocket revision lazily and generates audio.
6. Python writes output through the approved R2 artifact path and returns only
   metadata/object references.
7. Java verifies the artifact, settles/refunds credits, records history/audit,
   and issues a short-lived authorized URL.

Custom training is a separate, later workflow. It requires a dataset manifest,
speaker-rights evidence for every clip, train/validation/test separation,
versioned checkpoints, evaluation, and explicit model promotion. Enrollment
alone must never silently become training permission.

## Singing pipeline

1. Validate the source song and original-audio rights.
2. Run UVR/Demucs separation in the existing separate service boundary.
3. Select an authorized RVC model or approved reference conversion path.
4. Convert vocals with pitch/F0/index/protection controls.
5. Preserve instrumental and source-vocal artifacts for comparison.
6. Mix/export only after ownership, visibility, and artifact checks pass.

RVC conversion must not call the speech-cloning adapter, and speech cloning must
not be presented as singing conversion. ACE-Step remains outside this change.

## Core records and artifacts

Existing `voice_models`, `conversion_jobs`, `voice_model_authorizations`,
`uploaded_files`, `generated_files`, `audio_stems`, and `processing_events`
provide useful RVC foundations. A future speech workflow will need Java-owned
voice-profile, enrollment-consent, reference-quality, speech-job, model-version,
and evaluation records through a non-destructive migration approved separately.

R2 keys must be private and scoped by user/profile/job/version. Store no durable
audio or model artifact on GPU container disk.

## Model and version policy

Every generated artifact records engine, model ID, model revision, adapter
revision, runtime image digest, and evaluation status. Only an admin-approved,
license-reviewed model version can become selectable. An unready or unverified
model remains unavailable rather than falling back to mock output.
