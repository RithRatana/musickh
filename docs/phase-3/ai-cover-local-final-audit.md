# AI Song Cover — Local Development Final Audit

Date: 2026-12-03

## Overall result

**PASS for local lifecycle/API development — Real AI inference remains BLOCKED.**

This audit was read-only for application code and configuration except for the
approved stale route-test update and local signed-URL encoding fix. No database,
environment variable,
runtime configuration, GPU server, model weight, or VoxPocket component was
changed. No real inference was executed.

## Frontend audit

**PASS / PARTIAL**

- Canonical user URL is `/dashboard/song-conversion`.
- The existing implementation is reused through an authenticated middleware
  rewrite; there is no duplicate dashboard page file.
- The page contains original-song upload, metadata/quality display, waveform
  preview, authorized RVC model selection, model search, conversion settings,
  rights confirmations, job progress, cancellation, retry, visibility controls,
  abuse reporting, and before/after audio rendering when backend artifacts
  exist.
- The UI disables submission when the runtime is not a real GPU worker and
  labels the unavailable state honestly. It does not show mock audio as a
  completed cover.
- KH/EN branches cover the primary labels, settings, states, notifications,
  errors, and empty states. Static inspection found no automated browser test
  proving every language string or immediate language-switch behavior; this is
  therefore not an end-to-end localization PASS.
- Admin tool registration and worker completion notification links point to the
  canonical dashboard URL.

## Backend/API audit

**PASS / PARTIAL**

- Uploads require an approved authenticated user and CSRF protection.
- File names, extensions, MIME types, magic bytes, byte limits, FFprobe audio
  streams, duration, quality, and waveform metadata are checked.
- Source files and optional reference files are checked for ownership and
  active/non-deleted state.
- Target voice models must be active; reference audio is rejected when the
  selected model does not support it.
- Explicit target-voice authorization and original-audio rights confirmation
  are required before job creation.
- Job creation performs credit debit, records authorization/audit data, and
  enqueues asynchronously. Idempotency keys prevent duplicate submissions.
- User ownership checks protect job read, cancel, retry, visibility, and abuse
  operations. Cancellation refunds credits; failed/cancelled jobs can be
  retried.
- A real-worker/provider check and the Mock/provider guard reject Song Cover
  creation with `503` when real inference is not configured.
- The outdated official-tools test was updated to the approved canonical route
  `/dashboard/song-conversion`; related Admin and notification references were
  checked and already use that route.

## Worker integration audit

**PARTIAL / BLOCKED**

- Full-song worker composition is separated into Demucs separation, RVC
  conversion, mixing/export, and private artifact storage.
- Remote adapters use `/infer/separate` and `/infer/rvc`, a worker secret
  header, bounded HTTP timeouts, and temporary workspace cleanup.
- The Song Cover worker refuses to process in local mock mode and uses only the
  remote adapters for this pipeline. No fake audio path is accepted as Song
  Cover evidence.
- GPU manager readiness now requires both `/health` and `/ready`; liveness by
  itself is not treated as a ready worker. The canonical worker URL prefers
  `GPU_WORKER_URL` and supports the legacy `RUNPOD_WORKER_URL` fallback.
- The existing GPU server stub is not proof of readiness: it does not verify
  real RVC/Demucs model loading and has no demonstrated real inference result.
- No authenticated RTX worker endpoint was available during this audit.
- Heartbeat and Admin status code paths exist, but no real worker heartbeat,
  model load, or GPU inference was executed.

## Storage and security audit

**PASS / PARTIAL**

- Local development uses a path-safe local storage adapter; R2 uses a private
  S3-compatible adapter and presigned URLs.
- Download URLs are signed and default to a 900-second expiration. Local signed
  downloads verify expiry, HMAC signature, and safe paths.
- R2 object keys reject traversal characters. Temporary processing workspaces
  are removed in `finally` cleanup blocks.
- Secrets are read server-side; this audit did not print or inspect secret
  values.
- Local signed download query parameters now URL-encode filenames, preventing
  malformed download URLs for names containing spaces or reserved characters.
- Remaining risk: the repository does not provide a completed external
  end-to-end test proving R2 private-bucket policy, presigned URL expiry, and
  deletion/retention cleanup for Song Cover artifacts without credentials.
- Remaining risk: adapter authentication is only as strong as the configured
  secret and private network/TLS boundary; the worker stub itself must not be
  exposed publicly.

## Readiness decision

The project is suitable for local UI/API/lifecycle development and safe static
testing. It is **not ready for Real AI**, because no real RVC/Demucs inference
evidence exists and GPU worker/model readiness is unverified.
