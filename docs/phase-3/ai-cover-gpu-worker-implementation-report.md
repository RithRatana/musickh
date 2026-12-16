# AI Song Cover — GPU Worker Implementation Report

Date: 2026-12-03

## Result

The verified worker blockers were addressed in code and documentation without
starting or renting a GPU. The worker is **not yet ready for deployment** in
this checkout because no authorized RVC voice model, GPU endpoint, or secret
has been supplied. That is an intentional fail-closed state.

## Exact files changed

- Deleted `apps/workers/gpu_server_stub.py`.
- Added `apps/workers/gpu_server.py`.
- Updated `apps/workers/Dockerfile.gpu`.
- The Dockerfile now clones the official RVC runtime at pinned commit
  `81eed5e8f68b6bed1789f682fe78cdd324495afc` and installs its CUDA 12.8/Python
  3.12 requirements; there is no missing `COPY rvc-runtime` placeholder.
- Updated `apps/workers/worker_runner.py`.
- Updated `apps/api/app/services/music_engine_router.py`.
- Updated `apps/api/app/api/v1/song_conversion.py`.
- Updated `apps/workers/rvc/rvc_adapter.py` to reject unsupported
  reference-conditioned Seed-VC/TTS routing on the RVC-only path.
- Updated `apps/workers/separation/demucs_adapter.py` with strict ZIP path and
  required-stem validation.
- Updated `docs/deployment/production-deployment-prerequisites.md` and
  `docs/runpod/ai-cover-real-gpu-readiness.md`.
- Added `docs/runpod/ai-cover-gpu-worker-deployment.md`.
- Added this report.
- Downloaded the explicitly approved Demucs artifact outside Git at
  `/Users/rithpanharatana/.cache/musickh-ai/demucs/955717e8-8726e21a.th`.
- Removed only rebuildable project `__pycache__` and `.pytest_cache` directories
  to recover write space; no source, model, upload, database, dependency, or
  VoxPocket file was removed.

## Implemented features

- RVC calls the official RVC offline CLI at `RVC_CLI_PATH`; no mock or synthetic
  fallback exists in the GPU worker.
- RVC model and optional index paths are constrained to `RVC_MODEL_ROOT`.
- Demucs calls the real `python -m demucs` runtime with a local `--repo` model
  directory and returns a ZIP containing vocal and instrumental stems.
- `/ready` reports CUDA/PyTorch status, GPU name, runtime presence, model
  repository presence, loaded-model state, GPU-name guard, ffprobe status, and
  configured limits.
- `/health` remains process-liveness-only.
- Inference fails closed when `GPU_WORKER_SHARED_SECRET` is missing or invalid.
- Upload size limits, bounded concurrency, subprocess timeouts, redacted error
  diagnostics, duration validation, path traversal checks, and temporary-
  directory cleanup were added.
- RVC, Demucs, music-worker routing, Admin capability reporting, and the
  full-song path now use `effective_gpu_worker_url`, preferring
  `GPU_WORKER_URL` and falling back to `RUNPOD_WORKER_URL`.
- Docker requirements and the RVC runtime/model contract are documented
  without claiming unverified model licenses or GPU compatibility.
- `/ready` now requires the exact local Demucs artifact filename in addition to
  the Demucs runtime and model directory.
- Reference-conditioned remote requests no longer route to Seed-VC/TTS; they
  fail closed because the approved worker contract is real RVC model inference.

## Verification executed

- Python syntax compilation for the changed Python files — executed locally.
- Static source inspection for route names, canonical URL usage, fail-closed
  auth, and Docker references — executed locally.
- CPU-safe regression tests: `13 passed, 1 warning` across API configuration,
  storage/queue/GPU guards, worker audio fixtures, and full-song fixture tests.
- GPU worker import/readiness check — PASS; readiness correctly returned false.
- Reference-conditioned RVC path fail-closed check — PASS.
- No GPU service was started.
- No Docker image was built.
- One explicitly approved Demucs model artifact was downloaded; no RVC voice
  model was downloaded.
- No real inference was run.
- `nvidia-smi` is unavailable locally; no connected local CUDA device was
  detected.
- No worker listener or configured remote worker URL was available.

## Unresolved blockers

1. The exact authorized RVC `.pth` model and optional `.index`, plus the
   runtime's local HuBERT and RMVPE assets, have not been
   selected. Its source, file size, checksum, license, and voice-owner consent
   must be provided before any download. No RVC model can be chosen safely from
   this checkout alone.
2. The Demucs `htdemucs` artifact is downloaded and checksum-recorded locally
   as 84,141,911 bytes with SHA-256
   `8726e21a993978c7ba086d3872e7608d7d5bfca646ca4aca459ffda844faa8b4`.
   The official manifest identifies the file but does not publish a separate
   SHA-256, so deployment must preserve this URL/digest record.
3. PyTorch/CUDA/driver/RVC/Demucs compatibility remains unverified on an RTX
   4090.
4. A non-production private worker endpoint and non-empty shared secret are
   not configured.
5. Real `/health` and `/ready` evidence, RVC inference, Demucs separation,
   full-song mixing, storage, latency, VRAM, cancellation, and cleanup tests
   remain outstanding.
6. RVC reference-conditioned conversion requires an explicitly approved real
   RVC model workflow; Seed-VC/TTS is intentionally not substituted.

## Future deployment readiness

The implementation is **deployment-ready in structure but not operationally
ready**. It must remain `NOT READY` until the unresolved runtime/model/config
items are supplied and verified during an explicitly approved, bounded GPU test
window. No real Song Cover completion claim is made.
