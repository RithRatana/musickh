# AI Cover Studio Gap Analysis

Date: 2026-12-03  
Status: Audit result; implementation not authorized

## Existing capability

The repository already contains a substantial legacy/full-song RVC flow:

- source/reference upload checks and private storage abstraction;
- explicit voice and original-audio rights confirmations;
- authorized `VoiceModel` registry with model/index paths;
- `ConversionJob` lifecycle, credits, retries, cancellation, progress, stems,
  and generated-file links;
- remote RVC and remote Demucs/UVR adapters;
- local mock adapters that must remain development-only;
- authenticated Python internal routes and Java security/budget boundaries.

The Studio includes authenticated voice-studio and song-conversion pages, while
public pages describe the workflow separately.

## Missing or incomplete areas

### Upload and validation

- No single cover-specific contract unifies extension, MIME, magic-byte, size,
  duration, channels, sample rate, clipping, silence, and codec validation.
- No explicit source-song checksum/duplicate policy or source-rights evidence
  model specialized for cover workflows.

### Authorization

- Existing authorization flags are useful but do not fully separate source
  singer rights, target-model rights, conversion permission, publishing, and
  redistribution.
- The current model record is RVC-oriented and does not fully capture model
  provenance, training rights, version approval, or target-speaker consent
  scope.

### Inference and processing

- RVC and separation are present as boundaries, but a production real-GPU
  worker, verified weights, and end-to-end non-mock execution remain external
  dependencies.
- RMVPE is referenced by current workflows but is not independently benchmarked
  here for Khmer singing, accuracy, or GPU memory.
- Cleanup, alignment, loudness, clipping, phase, and mix validation need an
  explicit cover contract.

### Ownership and orchestration

- The active compatibility flow is still FastAPI/RQ-oriented in places; Java is
  the target authority.
- A cover-specific Java job/credit/event contract and provider reconciliation
  path are not complete.
- Adding another Python orchestrator would split retry, cancellation, credit,
  and ownership truth and is prohibited.

### Quality and evaluation

- No objective speaker-identity, F0, timing, melody, or artifact benchmark is
  wired to cover jobs.
- No blind native Khmer singing evaluation workflow exists.
- No accepted release thresholds have been approved; no scores are claimed.

### Product and export

- Preview/export requirements need a single authorized API contract for WAV/MP3,
  waveform metadata, signed URLs, expiration, visibility, and deletion.
- Original vocal, converted vocal, instrumental, mix, and export lineage need
  explicit history and retention semantics.

## Main blockers

1. Legal and consent evidence for both source audio and target voice model.
2. Verified non-mock RVC, RMVPE, and UVR/Demucs runtime/weights.
3. Java-authoritative cover job migration without duplicate orchestration.
4. Private artifact lineage and deletion guarantees.
5. Native Khmer singing benchmark and approved quality gates.
