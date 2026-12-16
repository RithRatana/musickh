# MusicKH AI — Instant Voice Conversion Readiness

Date: 2026-12-03  
Scope: Read-only source/report inspection. No code, schema, model, GPU, or
deployment changes were made.

## Final result

**BLOCKED for real Instant AI Voice Conversion.**

The existing project has a substantial no-training-per-song *pipeline
orchestration* foundation: an uploaded song can be stored and analyzed, an
active voice model can be selected, a queued conversion job can debit credits,
call Demucs then RVC through the existing worker boundary, mix the converted
vocals with the original instrumental, store private artifacts, and expose
job status/preview/download data. However, there is no verified GPU runtime,
no installed/validated RVC voice model in this checkout, and no real inference
evidence.

The requested upload-a-reference-and-convert behavior is additionally blocked
by an engine mismatch: ordinary RVC inference requires a pre-trained target
voice checkpoint (`.pth`, optionally `.index`). It does not become zero-shot
voice conversion merely because reference audio is uploaded. The existing
real RVC adapter explicitly rejects reference-conditioned requests. A
separate zero-shot/speaker-conditioned engine would be required for that UX,
with its own pinned runtime, model, license, consent, security review, and
compatibility evidence. It must not be silently labeled RVC.

## Inspection findings

### Existing and reusable

| Area | Evidence | Assessment |
|---|---|---|
| Frontend | `apps/web/src/app/dashboard/voice-conversion/page.tsx` uploads `song` or `reference`, lists `/song-conversion/models`, submits `/song-conversion/jobs`, polls jobs, previews audio, and exposes cancellation/retry/download-oriented job data. | Partial: main workflow UI exists. |
| Backend upload/storage | `apps/api/app/api/v1/song_conversion.py` validates MP3/WAV/FLAC, probes duration/metadata/quality, stores user-scoped objects, and returns signed previews. | Implemented structurally; not real-audio verified here. |
| Consent/license gate | The job API requires source-rights and voice-authorization confirmations; it creates `VoiceModelAuthorization` and audits the request. Active `VoiceModel` rows expose license/model metadata. | Partial: consent attestation exists, but provenance, checksum, expiry/revocation, and per-model evidence are not verified. |
| Job/credits | `ConversionJob`, `ProcessingEvent`, Redis/RQ dispatch, retry, cancellation, and failure credit refund are present. `run_full_song_conversion_job` records separation, conversion, mixing, and finalization stages. | Implemented structurally; runtime behavior remains unverified. |
| Demucs boundary | `apps/workers/gpu_server.py:/infer/separate` invokes local `python -m demucs` with local `htdemucs` repository settings and returns vocal/instrumental ZIP stems. | Runtime code exists, but no CUDA/model/readiness/inference evidence. |
| RVC boundary | `apps/workers/gpu_server.py:/infer/rvc` invokes the configured offline CLI; paths are constrained to the RVC model root. `apps/workers/Dockerfile.gpu` pins an RVC checkout and PyTorch/CUDA installation inputs. | Runtime code exists, but no model, worker, or real output evidence. |
| Private artifacts | `apps/api/app/services/storage.py` and song-conversion serialization use private storage keys and signed download URLs. | Structurally present; storage privacy acceptance test not run. |
| VoxPocket | No VoxPocket files or code were modified by this review. | Preserved and out of scope. |

### Missing or blocked

1. **GPU worker is not connected.** No verified RTX 4090 endpoint, secret,
   `/health` response, `/ready: true` response, CUDA/PyTorch telemetry, or
   model-loaded evidence is available. The local configuration defaults to
   `AI_MOCK_MODE=true`, `GPU_PROVIDER=mock`, and a local fallback URL in
   `apps/api/app/core/config.py`.
2. **RVC voice weights are absent.** The seed metadata references:
   `models/rvc/mekong_acoustic_male.pth/.index`,
   `phnom_penh_female.pth/.index`, `khmer_narrator.pth/.index`, and
   `warm_lofi.pth/.index`; none of those files exists in the repository
   checkout. No model source URL, byte size, SHA-256, immutable revision, or
   license/voice-owner evidence is attached to those records.
3. **Demucs is not validated locally.** The worker is configured for
   `htdemucs` and the documented official artifact, but this review did not
   download, install, load, or run it. No real stem output was produced.
4. **Reference upload is not an RVC zero-shot path.** The frontend describes a
   Seed-VC-style reference flow, but `apps/workers/rvc/rvc_adapter.py` rejects
   any non-empty reference for the real RVC adapter with an explicit
   unsupported-reference error. The full-song job still passes the reference
   to that adapter, so selecting/uploading a reference cannot complete on the
   real RVC path.
5. **Voice model registry is not runtime validation.** `VoiceModel` stores
   paths and claims such as `authorized_original` or `cc_by_contributor`, but
   the inspected schema/seed does not prove that the files exist, match a
   checksum, load in the pinned runtime, or carry documented consent scope.
6. **Separate service adapters are readiness boundaries, not proof of
   inference.** `services/python/voice-conversion` and
   `services/python/vocal-separation` report configuration/readiness metadata,
   while the end-to-end Song Cover path is executed by `apps/workers` through
   the authenticated GPU worker. No real result crosses either path here.
7. **End-to-end acceptance evidence is absent.** There is no verified real
   upload → Demucs → RVC → mix → private storage → preview/download run, and
   no measured VRAM, latency, synchronization, Khmer/English quality,
   cancellation cleanup, or private artifact isolation result.

## Instant conversion decision

### With an existing authorized RVC model

**Possible without training each song**, once the approved `.pth` (and
optional `.index`), RVC runtime assets, Demucs model, GPU worker, secrets, and
compatibility checks are supplied. The source song is separated and its vocal
stem is converted using the already-trained target model; no per-song model
training is required.

### With only a newly uploaded reference voice clip

**Not possible with the current ordinary RVC contract.** A reference clip can
be validated and stored, but it cannot be treated as an RVC target model. To
support this UX, the project would need an explicitly selected zero-shot or
speaker-conditioned conversion engine, not a disguised RVC fallback. That
engine is not present or approved in the inspected implementation.

## Checks performed

- Read `AGENTS.md`, `ARCHITECTURE.md`, and
  `docs/architecture/musickh-ai-structure.mmd`.
- Inspected existing Phase 3, RunPod, AI Cover, and Voice Studio reports.
- Inspected frontend upload/job/preview flow, API authorization/upload/job
  flow, storage adapter, worker runner, GPU worker, Docker configuration,
  model registry, and Python service adapters.
- Verified the seeded RVC model paths are absent from this checkout.
- Verified `apps/workers/gpu_server_stub.py` is absent and the real worker
  implementation is present.
- No GPU service was started; no paid resource was used; no model was
  downloaded; no Docker image was built; no real inference was run.
- No code or database schema tests were run because this was an explicitly
  read-only readiness review and no implementation was changed.

## Necessary next steps only

1. Approve one specific target workflow: an existing authorized RVC model, or
   a separately reviewed zero-shot engine for reference-only conversion.
2. For each approved model/engine, provide or approve the exact source,
   immutable revision, size, SHA-256, license, consent scope, and storage
   location. Do not download until this approval is explicit.
3. Prepare a non-production private GPU worker with the pinned runtime,
   CUDA/PyTorch compatibility, local Demucs/RVC assets, HTTPS/private routing,
   worker secret, bounded spending, concurrency, timeout, and shutdown policy.
4. Run authenticated `/health` and `/ready`, then perform a real bounded
   acceptance test covering separation, conversion, mix, audio metadata,
   preview/download privacy, job failure/retry/cancel, refunds, and cleanup.

Until those steps pass with evidence, the correct status remains **BLOCKED**;
the repository must not claim real Instant AI Voice Conversion or production
readiness.
