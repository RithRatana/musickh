# Data and Storage Design

**Status:** Conceptual design only; no schema or data changes.

## Existing and target records

The audit found existing voice/model, generation/conversion job, authorization, audio-stem, and processing-event concepts. Future additive Java-owned records should normalize these concepts into `voice_profiles`, `voice_references`, `voice_model_versions`, `voice_authorizations`, `studio_jobs`, `job_artifacts`, `evaluation_runs`, and `audit_events`. Exact migrations require a separate approval and compatibility review.

## Artifacts

Cover artifacts include source audio, separated vocals/instrumental, pitch data, converted vocals, mix, and WAV/MP3 exports. Speech artifacts include consented reference audio, generated audio, and evaluation material. Each artifact stores owner, job, purpose, content type, checksum, size, retention class, and deletion state.

R2 remains private. Keys are tenant/job scoped and never user-controlled. GPU disks are temporary only; workers upload through authorized server-side paths. Downloads use short-lived signed URLs issued after Java authorization. Failed and cancelled temporary artifacts are cleaned by an idempotent lifecycle worker; legal holds override deletion.

Credits are reserved, settled on success, and refunded exactly once on eligible failure/cancellation by Java. Provider/GPU cost accounting is separate from user credits.
