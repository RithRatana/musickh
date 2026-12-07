# Seed-VC License and Prototype Integration Review

**Project:** MusicKH AI  
**Review date:** 2026-12-03  
**Scope:** License and artifact-rights review plus a non-executing integration plan. No code, model files, Docker image, GPU worker, or VoxPocket assets were changed.

## Decision

**Commercial production status: NOT CLEARED / BLOCKED pending legal and artifact-rights verification.**

Seed-VC is technically relevant to the requested `reference voice → singing voice conversion` workflow: the project documents zero-shot singing voice conversion, F0 conditioning, and a 44.1 kHz singing checkpoint. However, the repository and the published checkpoint are labeled GPL-3.0, and the repository is archived/read-only. GPL-3.0 is not an automatic prohibition on commercial use, but it can impose source-distribution and other obligations that must be evaluated against MusicKH AI's distribution and service model. This report is not legal advice.

The model-card license label is evidence of the publisher's declared terms, not independent legal clearance for every artifact used by the runtime. Commercial approval also requires a compatible-rights inventory for all checkpoints, dependencies, code, datasets, and voices used in production.

## Evidence reviewed

| Item | Finding | Production implication |
|---|---|---|
| [Seed-VC repository](https://github.com/Plachtaa/seed-vc) | GPL-3.0; archived/read-only; documents zero-shot SVC and a 44.1 kHz Whisper-small/BigVGAN singing model | Legal review and maintenance-risk review are required before adoption |
| [Seed-VC LICENSE](https://github.com/Plachtaa/seed-vc/blob/main/LICENSE) | GPL-3.0 project license | Do not assume compatibility with a proprietary production distribution |
| [Published singing checkpoint](https://huggingface.co/Plachta/Seed-VC/blob/main/DiT_seed_v2_uvit_whisper_base_f0_44k_bigvgan_pruned_ft_ema.pth) | Model card declares GPL-3.0; reported size is 821 MB; reported SHA-256 is `883d19be9fe9c4bb2dce30d545cd77e5ed2b6326c7ed1c4d9a7ce8e555b163f9` | Verify the exact file and checksum before any approved staging; do not download in this review |
| [Seed-VC SVC configuration](https://github.com/Plachtaa/seed-vc/blob/main/configs/presets/config_dit_mel_seed_uvit_whisper_base_f0_44k.yml) | References the 44.1 kHz model, Whisper-small, BigVGAN, OpenVoice timbre-shifter assets, CAMPPlus and F0 conditioning | Each referenced artifact needs its own source, license, checksum and commercial-use review |
| [Seed-VC paper](https://arxiv.org/abs/2411.09943) | Research evaluation includes singing conversion and compares against RVC; it is not evidence of Khmer production quality or commercial readiness | Khmer quality must be tested with authorized material |

The checkpoint is a PyTorch pickle-style file. It must be treated as an untrusted binary until its checksum and provenance are verified, and loaded only in an isolated worker environment.

## What is and is not commercially usable now

### Usable in principle

- Seed-VC's declared GPL-3.0 terms do not, by themselves, forbid commercial activity.
- A private, authorized prototype may be technically evaluated after the project owner approves the exact artifacts and accepts the applicable license obligations.

### Not approved for MusicKH AI production yet

- The GPL-3.0 obligations have not been mapped to MusicKH AI's intended proprietary application, worker distribution, hosted service, and customer-facing terms.
- The full dependency and model-weight inventory is not cleared. The configuration references Whisper-small, BigVGAN, OpenVoice timbre-shifter assets, CAMPPlus and other runtime components; their individual terms and artifact provenance must be recorded.
- No checksum verification has been performed locally because downloading model files is prohibited for this task.
- No voice-owner consent or rights record exists here for arbitrary reference voices. A reference clip must be authorized by the uploader/voice owner and must not be treated as permission to clone a real person.
- The Seed-VC repository is archived, creating maintenance and security risk for a production dependency.

**Result:** do not advertise or enable Seed-VC commercial production until legal review and the artifact/voice-rights gates pass. If MusicKH AI requires a proprietary closed-source deployment incompatible with GPL obligations, select a separately reviewed permissive or commercially licensed engine instead.

## Existing MusicKH AI integration boundary

The existing system already has the correct broad separation:

1. Next.js owns the voice-conversion UI and upload/job controls.
2. The existing API/worker job flow handles ownership, consent fields, credits, job status, cancellation, retry/refund, private storage and signed access.
3. The Python worker performs Demucs separation, voice conversion through the existing remote adapter boundary, mixing and artifact storage.
4. The GPU worker already exposes authenticated inference routes and separates `/health` (process liveness) from `/ready` (runtime readiness).

The current real RVC adapter intentionally rejects a reference-conditioned request rather than silently substituting Seed-VC, TTS or mock inference. This is correct behavior and must remain unchanged. The existing RVC path and VoxPocket must not be modified for a Seed-VC prototype.

## Prototype integration plan (no implementation performed)

Reuse the existing full-song job and storage pipeline. Add one explicit engine capability at the existing Python adapter boundary only after rights approval:

1. **Capability selection:** route a model/reference request explicitly to `seed-vc-svc`; keep authorized pre-trained RVC requests on the existing RVC adapter. Do not infer the engine from an arbitrary uploaded file.
2. **Worker runtime:** pin a reviewed Seed-VC commit and its Python environment in the existing GPU-worker image. Stage all files outside Git using explicit local paths. Set offline flags and disable first-run auto-download; readiness must fail if any required file is absent.
3. **Model manifest:** record filename, source URL, license, owner/consent status, SHA-256 and expected sample rate for the Seed checkpoint and every transitive model asset. Reject mismatches.
4. **Input contract:** pass the Demucs vocal stem, normalized to the model's required 44.1 kHz format, plus an authorized reference clip within the runtime's documented duration. The current UI/backend reference-duration rules must be reconciled before implementation; do not silently broaden them.
5. **Inference:** invoke Seed-VC's documented offline SVC command with explicit local config/checkpoint, F0 conditioning enabled for singing, bounded diffusion steps, fp16 only when the detected CUDA/runtime supports it, and a per-job timeout. Do not call a remote download path.
6. **Output validation:** verify the output exists, is decodable, has the expected duration/sample rate/channels, and is not empty before mixing it with the original instrumental. Reuse existing private storage, preview and signed-download behavior.
7. **Readiness/security:** `/ready` should report CUDA, runtime dependency, exact model/config/auxiliary-asset status and checksum results. `/health` remains liveness-only. Preserve authenticated inference, bounded concurrency, temporary-directory cleanup and cancellation behavior.
8. **Rights enforcement:** require explicit reference-voice consent and model license status in the existing job/model authorization path. Never expose a generic “clone any voice” option.

No database schema change is justified at this stage. First determine whether the existing model capability/settings metadata can represent `seed-vc-svc`; only add a contract field if the existing API cannot do so without ambiguity.

## Required gates before a GPU prototype

### Gate 1 — Legal and artifact approval

- Written review of GPL-3.0 obligations for the planned deployment and distribution model.
- Complete dependency/model manifest with compatible commercial terms, exact sources and checksums.
- Explicit voice-owner consent and acceptable-use policy for reference audio.
- Approval of the exact model files, sizes, sources and any storage/download cost.

### Gate 2 — Offline worker validation

- Static command/config tests and fail-closed readiness tests with no model download.
- Verify the worker rejects missing files, bad checksums, missing secret, unsupported audio and over-limit requests.
- Verify no RVC or VoxPocket behavior changes.

### Gate 3 — Approved GPU pilot

Only after explicit approval for provider, GPU, price and maximum spend:

- Confirm CUDA/PyTorch compatibility, model loading and `/ready`.
- Run authorized Khmer and English singing samples through Demucs → Seed-VC → mix.
- Measure pitch correlation, timing/onset drift, intelligibility, artifacts, instrumental preservation, VRAM, latency, concurrency, cleanup and cancellation/refund behavior.
- Retain only private test artifacts and remove them according to the existing retention policy.

## Current blockers and final status

- Seed-VC runtime is **not integrated** into the existing worker.
- Seed-VC model files and auxiliary weights are **not staged or locally verified**.
- Commercial license compatibility is **not legally cleared**.
- Artifact checksums have **not been verified locally**.
- No authorized voice-owner consent record for a real test voice has been supplied.
- No GPU worker, model download or real inference was started in this review.

**Final status: BLOCKED for commercial production and real GPU acceptance testing.** The next necessary action is approval of the exact artifact/license manifest and legal treatment; only then should the prototype adapter be implemented and a separately approved GPU pilot scheduled.
