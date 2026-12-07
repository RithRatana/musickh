# Voice Studio Phase 1 Gap Analysis

Date: 2026-12-03  
Status: Audit result; implementation not started

## Summary

The repository has a meaningful authorized RVC conversion foundation, but it
does not yet implement high-fidelity speech cloning or a complete voice-profile
enrollment/training system. Current readiness is insufficient for identity
similarity claims.

## Existing components

| Component | Current state | Phase 1 implication |
|---|---|---|
| `services/python/voice-conversion/` | Internal FastAPI job boundary, RVC adapter, consent checks, lazy readiness, queue/status/cancel | Preserve for RVC; do not use as VoxPocket authority |
| `apps/workers/rvc/` | Remote RVC adapter and explicit local mock adapter | Preserve; production must fail when real worker/weights are absent |
| `apps/workers/separation/demucs_adapter.py` | Separate remote Demucs/UVR boundary | Preserve as a separate pre/post-processing pipeline |
| `apps/api/app/services/storage.py` | Local/R2 abstraction with private presigned access | Reuse only through authorized Java/business flow for new artifacts |
| `voice_models` and authorizations | RVC-oriented model path/index and rights attestations | Insufficient for consented speech profiles and model provenance |
| `conversion_jobs` | Full-song RVC lifecycle, rights flags, credit cost, retry/cancel | Not a speech-cloning job schema |
| Java AI orchestrator | Internal auth, provider usage ledger, external budget guard, visibility policy | Needs authoritative voice-job/provider dispatch integration |
| FastAPI compatibility flow | Currently active for several legacy jobs | Must migrate ownership incrementally; do not add a second orchestrator |

## Missing functionality

### Enrollment and consent

- No dedicated voice-profile lifecycle with owner verification.
- No durable consent version, scope, expiry, revocation, or re-consent policy.
- No separation between “may clone for self” and “may train/redistribute model.”
- No legal/provenance evidence attached to every reference clip.

### Reference quality

- No production reference validator for speech activity, noise, clipping,
  reverberation, transcript alignment, or speaker purity.
- No reference-selection policy or quality score that blocks poor enrollment.

### Speech cloning

- No VoxPocket dependency, pinned revision, model artifact, isolated service,
  or production inference adapter.
- Existing TTS adapter is Coqui-compatible and unconfigured; it is not VoxPocket.
- No Java-owned speech-cloning job/history/credit contract.

### Training and model management

- No dataset manifest, clip-level rights ledger, train/validation/test split,
  checkpoint registry, evaluation gate, promotion, rollback, or deletion flow.
- No model artifact encryption/access policy specific to voice profiles.

### Evaluation

- No speaker-embedding similarity implementation or calibration set.
- No objective Khmer pronunciation evaluation integrated with human review.
- No blind native-speaker listening workflow.
- No singing identity/melody preservation benchmark connected to RVC jobs.

## Licensing findings

Verified from the referenced model page: the VoxPocket model is labeled
Apache-2.0 and the card describes Khmer cloning usage. Unresolved questions:

- Which exact “v5” revision is intended, and what immutable revision/checksum
  will be used?
- Whether the model weights, code, and all upstream/base-model terms permit the
  intended commercial deployment as a combined artifact.
- Whether the training data has documented consent and commercial-use rights.
- Whether private/full dataset materials may be accessed, copied, or used for
  retraining by MusicKH AI.
- Whether model redistribution, hosted inference, and derivative fine-tunes are
  permitted under every applicable upstream license.

The model license label alone does not clear the dataset or voice-rights risks.

## Migration risks

- Adding speech jobs to the current FastAPI database flow could create a second
  authority and split credit/job state.
- Reusing RVC `VoiceModel` fields for speech profiles would hide materially
  different consent, dataset, and retention semantics.
- Sending private reference audio through public worker URLs could expose voice
  data.
- Similarity metrics can overstate identity preservation without speaker,
  language, emotion, and recording-condition calibration.
- Existing mock adapters can produce false confidence if readiness gates are
  not enforced.
