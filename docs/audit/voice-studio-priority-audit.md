# MusicKH AI Voice Studio Priority Audit

Date: 2026-12-03

## Outcome

The existing Voice Studio is the only Studio tool currently enabled, but it is
not yet production-ready for neural inference in this checkout. The user-facing
full-song conversion flow is wired through the existing authenticated FastAPI
job API, Redis/RQ-compatible queue, database job records, private storage
adapter, consent attestation, credits, progress events, cancellation, retry,
and export pipeline. Local execution still selects explicit mock DSP adapters
because the configured runtime is development-only.

No new AI engine was integrated during this audit. This is intentional: the
required GPU worker, model weights, storage credentials, and verified Khmer
inference environment are not configured.

## Engine decision

| Engine | Verification result | Decision |
|---|---|---|
| VoxCPM2 | Official project documents Apache-2.0 code/weights, 2B parameters, 30 languages including Khmer, voice design, controllable cloning, and 48 kHz output. The published quick start requires Python 3.10–3.12, PyTorch 2.5+, and CUDA 12+. | Primary Khmer TTS/cloning candidate. Not integrated: no approved GPU worker, weights, model-serving contract, or real Khmer acceptance test is configured. |
| RVC | Official RVC repository is MIT-licensed and documents voice conversion/training; the current repository already has an authenticated remote RVC adapter and consented model registry. | Secondary voice-conversion engine. Existing remote path is implemented, but no remote worker or authorized weights are configured locally; local path is explicitly mock DSP. |
| Qwen3-TTS | Official project is Apache-2.0 and supports cloning/design, but its published language list contains ten languages and does not include Khmer. | Optional non-Khmer engine only. Do not select it for Khmer or enable it as the primary engine. |

## Current runtime findings

The local configuration reports:

- `AI_MOCK_MODE=True`
- `GPU_PROVIDER=mock`
- no remote GPU worker configured
- no R2 credentials configured
- no VoxCPM2 model path or serving endpoint configured
- no verified Khmer TTS model acceptance fixture

The Python voice-conversion service also contains an honest `model_not_configured`
state and does not download weights automatically. The older Coqui-compatible
TTS adapter remains a boundary only; it is not treated as VoxCPM2 and is not
claimed as a working Khmer engine.

## Features currently implemented

- Consent-gated full-song voice conversion.
- Source-audio rights confirmation.
- Authorized voice-model registry and active-model filtering.
- User-owned source/reference upload checks.
- Private generated-file storage abstraction and signed downloads.
- Credit debit/refund lifecycle.
- Idempotent queued jobs, progress events, cancellation, retry, and export.
- Admin voice-model registration/toggle, job operations, GPU status, and Studio
  availability control.
- Backend authorization and ownership checks for conversion jobs and generated
  files.

## Blocked features

- VoxCPM2 Khmer TTS.
- Consent-based VoxCPM2 cloning and voice design.
- Production neural RVC inference in this environment.
- Voice training/fine-tuning job lifecycle and model artifact promotion.
- A production personal voice library for VoxCPM2/RVC artifacts.
- Verified Khmer quality, latency, GPU-memory, and abuse-safety benchmarks.
- Admin provider/model-version selection wired to an actual Voice Studio engine.

## Required next task

Provision an isolated GPU worker in a non-production environment with an
approved VoxCPM2 model artifact, CUDA-compatible runtime, private object
storage, Redis TLS, internal service authentication, and a worker contract for
asynchronous TTS/clone jobs. Then implement and test the VoxCPM2 adapter behind
the existing Python voice service and FastAPI job lifecycle before enabling any
new Voice Studio capability.

## Sources

- [VoxCPM official repository](https://github.com/OpenBMB/VoxCPM)
- [Qwen3-TTS official repository](https://github.com/QwenLM/Qwen3-TTS)
- [RVC official repository](https://github.com/RVC-Project/Retrieval-based-Voice-Conversion-WebUI)
- [RVC official license](https://github.com/RVC-Project/Retrieval-based-Voice-Conversion-WebUI/blob/main/LICENSE)
