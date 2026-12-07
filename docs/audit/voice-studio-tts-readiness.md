# MusicKH AI Voice Studio TTS Readiness

Date: 2026-12-03

## Decision

Text-to-Speech is **not enabled** in this checkout. Enabling it would expose a
generation flow without a real inference engine, GPU worker, asynchronous TTS
job contract, or private R2 output path. The feature therefore remains
fail-closed until those dependencies are provisioned and verified.

No mock audio, placeholder success response, or fake production integration was
added.

## VoxCPM2 verification

The official VoxCPM project documents:

- Apache-2.0 licensing for the project.
- VoxCPM2 as a 2B-parameter model with 48 kHz output.
- Khmer among its published 30 supported languages.
- Voice design and controllable voice-cloning capabilities.
- Python 3.10–3.12, PyTorch 2.5+, and CUDA 12+ requirements.
- Published real-time performance measurements on an NVIDIA RTX 4090.

These are upstream capabilities, not capabilities verified in MusicKH AI. The
repository has no `voxcpm` dependency, no VoxCPM2 weights or model path, no
configured GPU worker endpoint, and no Khmer acceptance test executed against
the model. VoxCPM2 is therefore a proposed primary engine, not an integrated
engine.

## Repository gaps blocking TTS

- No Studio TTS page is connected to a generation API.
- No TTS job entity/migration or Java-owned asynchronous job lifecycle exists.
- No Python worker adapter performs VoxCPM2 inference.
- The configured local runtime reports `AI_MOCK_MODE=True` and
  `GPU_PROVIDER=mock`.
- No remote GPU worker is configured.
- No R2 credentials are configured for generated audio output.
- No verified voice catalog exists for Khmer or English TTS.
- Credit reservation/debit, ownership checks, signed download URLs, progress
  events, cancellation, and history still need to be connected specifically to
  a TTS job.

## Safe implementation boundary

The next implementation should provision and verify, in a non-production
environment, an isolated VoxCPM2 GPU worker and model artifact; then add the
authenticated TTS contract, Java job/credit ownership, private R2 artifact
storage, and the frontend flow. The acceptance test must generate real Khmer
audio and verify progress, preview, download, history, authorization, limits,
and credit settlement. English should be enabled only after the same real test
passes.

Voice cloning, voice conversion, voice training, voice enhancement, and other
unfinished Voice Studio capabilities are outside this task and must remain
non-functional.

## Sources

- [VoxCPM official repository](https://github.com/OpenBMB/VoxCPM)
- [VoxCPM official license](https://github.com/OpenBMB/VoxCPM/blob/main/LICENSE)
