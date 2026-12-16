# AI Song Cover GPU Worker Deployment

Date: 2026-12-03

This document describes the non-production deployment boundary for the Song
Cover RVC, separation, SoulX-Singer-SVC, and ACE-Step worker. No GPU or paid
resource is created by this repository change.

## Worker image

`apps/workers/Dockerfile.gpu` uses an NVIDIA CUDA 12.8 cuDNN runtime, Python
3.12, the matching PyTorch 2.7.1/torchaudio 2.7.1 CUDA 12.8 pair, and Demucs
4.0.1. The selected PyTorch, CUDA driver, Demucs, and RVC runtime versions
still require compatibility testing on the allocated GPU; the Dockerfile is
not evidence that a particular RTX 4090 driver stack has been validated.

The Dockerfile clones the official RVC repository at fixed commit
`81eed5e8f68b6bed1789f682fe78cdd324495afc`, verifies
`/opt/rvc/infer/cli.py`, and installs its CUDA 12.8/Python 3.12 dependency
file. It does not clone or download model weights. The worker invokes the
official offline CLI at `/opt/rvc/infer/cli.py`.

The RVC CLI shape implemented here follows the official RVC Project offline
inference documentation:

- [RVC offline CLI documentation](https://github.com/RVC-Project/Retrieval-based-Voice-Conversion-WebUI/blob/main/docs/en/cli.md)
- [RVC Project repository](https://github.com/RVC-Project/Retrieval-based-Voice-Conversion-WebUI)

The project’s license, transitive dependencies, and any model license must be
reviewed for the intended use. This repository does not grant or infer those
rights.

SoulX is installed into a separate `/opt/soulx-venv` with its pinned
PyTorch/torchaudio 2.2.0 CUDA 12.1 pair. BS-RoFormer and ACE-Step share a
separate `/opt/ai-model-venv` so their dependency upgrades do not alter the
RVC/Demucs environment. Keep all three environments separate because their
dependency pins differ.

## Required model files

RVC:

- `RVC_MODEL_ROOT` must contain the authorized `.pth` model file passed by the
  business API.
- An `.index` file must be present when `index_rate > 0` and the selected RVC
  runtime requires explicit retrieval indexing.
- `RVC_REQUIRED_MARKER` may name a deployment manifest/checksum marker. If set,
  readiness requires that marker.
- The official runtime also requires local HuBERT assets at
  `RVC_HUBERT_ROOT` (default `/opt/rvc/assets/hubert_base`) and RMVPE weights
  at `RVC_RMVPE_FILE` (default `/opt/rvc/assets/rmvpe/rmvpe.pt`) for the
  configured `rmvpe` pitch method. `/ready` remains false until both are
  present; this worker never downloads them.
- Model paths are restricted to `RVC_MODEL_ROOT`; traversal and outside-root
  paths are rejected.

Demucs:

- `DEMUCS_MODEL_DIR` must be a local Demucs model repository containing the
  selected `DEMUCS_MODEL_NAME` (default `htdemucs`).
- `DEMUCS_MODEL_FILE` defaults to `955717e8-8726e21a.th`; `/ready` remains
  false until that exact local artifact is present.
- `DEMUCS_REQUIRED_MARKER` may name a checksum/review marker required by the
  deployment process.
- The worker invokes the real `python -m demucs` command with `--repo`; it does
  not download weights during inference.
- The approved `htdemucs` artifact is `955717e8-8726e21a.th` from the [official
  Demucs artifact URL](https://dl.fbaipublicfiles.com/demucs/hybrid_transformer/955717e8-8726e21a.th).
  The local deployment copy is outside Git at
  `/Users/rithpanharatana/.cache/musickh-ai/demucs/955717e8-8726e21a.th`, with
  size `84,141,911` bytes and SHA-256
  `8726e21a993978c7ba086d3872e7608d7d5bfca646ca4aca459ffda844faa8b4`.
  The official file manifest identifies the artifact but does not publish a
  separate SHA-256; record this URL and digest in the GPU deployment manifest.
- Mount that external directory at `/opt/demucs-models` (or set
  `DEMUCS_MODEL_DIR` to the mounted directory), and set `TORCH_HOME` to a
  reviewed persistent cache so acceptance runs cannot download weights.
- Demucs local-repository loading is based on the upstream `--repo` behavior;
  see the [official Demucs pretrained model implementation](https://github.com/facebookresearch/demucs/blob/main/demucs/pretrained.py).

BS-RoFormer:

- `BS_ROFORMER_MODEL_DIR` must contain the configured
  `BS_ROFORMER_MODEL` checkpoint. `/ready` reports `bs_roformer_ready: false`
  until the runtime and exact checkpoint file are present.
- The worker invokes Audio Separator directly with the requested
  `bs_roformer` engine. A missing model returns an error; the worker does not
  substitute Demucs or mock separation.
- `BS_ROFORMER_PYTHON` points to the isolated `/opt/ai-model-venv` interpreter.

SoulX:

- `SOULX_MODEL_DIR` must be mounted externally and contain
  `model-svc.pt` and `rmvpe/rmvpe.pt`; the image deliberately contains no
  checkpoints.
- `SOULX_RUNTIME_ROOT`, `SOULX_SVC_CLI_PATH`, `SOULX_CONFIG_PATH`, and
  `SOULX_PYTHON` point to the pinned source checkout and isolated virtual
  environment created by the Dockerfile.
- Set `SOULX_ENABLED=true` only after the approved model, RMVPE asset, voice
  consent policy, and `/ready` checks have been verified.

ACE-Step:

- `/opt/ace-step/infer.py` is the official runtime entrypoint. The worker
  supplies request-specific parameters through a temporary DataSampler input
  file and invokes the supported `--checkpoint_path` / `--output_path` options.
- `ACE_STEP_MODEL_DIR` must contain a Hugging Face snapshot with the
  `ace_step_transformer`, `music_dcae_f8c8`, `music_vocoder`, and `umt5-base`
  model files. `/ready` reports `ace_step_ready: false` until all are present.
- `ACE_STEP_PYTHON` points to `/opt/ai-model-venv`; inference is bounded by the
  worker's job semaphore and writes no checkpoint into the image.

## Readiness and security contract

- `/health` reports process liveness only.
- `/ready` reports CUDA availability, PyTorch CUDA version, GPU name, runtime
  presence, per-engine checkpoint readiness, loaded-model state, limits, and
  the overall readiness result.
- `/ready` is `ready: false` when the shared secret, CUDA, RVC runtime/model
  repository, Demucs executable/model repository, or required markers are
  missing.
- Every `/infer/*` route requires `X-Worker-Secret`; an empty configured secret
  fails closed with `503`.
- Uploads are streamed into a temporary directory with a byte limit.
- Inference uses a bounded semaphore, a subprocess timeout, redacted failure
  diagnostics, and `TemporaryDirectory` cleanup.
- No browser cookie, database credential, or database write is handled by the
  worker.

## Secure RunPod procedure after approval

1. Build and scan the image from a pinned RVC source checkout and pinned model
   manifests; do not put model downloads in the request path.
2. Allocate one non-production RTX 4090 only after explicit spending approval.
3. Inject `GPU_WORKER_SHARED_SECRET` through the provider secret mechanism;
   never bake it into the image or logs.
4. Expose the worker only through a private/TLS endpoint and configure the API
   `GPU_WORKER_URL`; `RUNPOD_WORKER_URL` remains the fallback.
5. Set `RVC_MODEL_ROOT`, `DEMUCS_MODEL_DIR`, model names, and review markers.
6. Confirm `/health`, then `/ready`; do not accept jobs while `/ready` is false.
7. Run bounded, authorized RVC and Demucs acceptance samples and record model
   revisions, checksums, GPU name, peak VRAM, latency, output metadata, and
   cleanup behavior.
8. Keep the existing RunPod provider adapter’s concurrency, startup timeout,
   idle timeout, and daily spend breaker enabled. Stop the worker after the
   approved test window and reconcile any orphaned resource.

This procedure is not evidence of a production deployment or a completed
inference test; record those results separately with model revisions,
checksums, GPU metrics, output validation, and error details.
