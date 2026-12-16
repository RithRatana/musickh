# AI Song Cover — RTX 4090 Real-GPU Readiness

Date: 2026-12-03

## Scope and safety

This is a non-billable preparation audit. No RunPod Pod or Serverless Endpoint was
created, started, rented, or purchased. No API key, secret value, production
configuration, database data, or model weight was exposed or changed. No mock
audio was used as evidence of readiness.

## Current result

**Status: NOT READY FOR ADMIN REAL-AUDIO TEST**

The repository has remote RVC and Demucs adapters and a fail-closed GPU worker
implementation, but no verified RTX 4090 worker endpoint is currently available
to test. The worker now exposes a readiness probe, but readiness remains false
until the approved runtime, local model repositories, CUDA, and secret are
present.

## Architecture verified

- `apps/workers/rvc/rvc_adapter.py` calls the remote `/infer/rvc` endpoint.
- `apps/workers/separation/demucs_adapter.py` calls `/infer/separate`.
- `apps/api/app/services/gpu_manager.py` owns RunPod Pod health/lifecycle checks.
- Java remains the target authoritative orchestration boundary; this request did
  not add a second orchestrator.
- The Song Cover API remains fail-closed when `AI_MOCK_MODE=true` or the provider
  is `mock`.

## Readiness contract

An Admin test may only be marked ready when all of the following are true:

1. `GET /health` returns process liveness without secrets.
2. `GET /ready` returns `ready: true` and reports loaded RVC and Demucs model
   revisions plus CUDA/GPU telemetry.
3. The worker authenticates internal calls with `X-Worker-Secret` or the
   approved internal service-auth mechanism.
4. RVC and Demucs inference each pass a real non-production audio test.
5. Output audio is playable and stored through the private artifact flow.
6. Heartbeat reports the same worker URL and readiness state without exposing
   credentials.

The Admin GPU health check now requires both `/health` and `/ready`; a liveness
response alone is no longer treated as an online real worker.

## Canonical URL

The user-facing canonical URL remains:

`/dashboard/song-conversion`

The physical existing implementation remains under the existing Voice Studio
folder and is reached through an authenticated middleware rewrite. There is no
duplicate `apps/web/src/app/dashboard/song-conversion/page.tsx` page.

## Blockers

- No RTX 4090 worker has been provisioned or made available for validation.
- RVC `.pth`/`.index` model weights are not verified as installed on a GPU
  worker.
- Demucs weights are not verified as installed and loaded on a GPU worker.
- No real separation, RVC conversion, mix, preview, or download acceptance test
  has passed in this environment.
- `apps/workers/gpu_server.py` must not be treated as proof of production
  readiness until the operator-supplied runtime/model files pass real inference
  and the deployment records model revisions, checksums, CUDA/GPU telemetry,
  bounded concurrency, cleanup, and authenticated worker controls.

## Exact next step requiring approval

Approve a controlled, non-production RTX 4090 test window and provide an
approved worker image/model source. Only after that approval should an operator
prepare the worker, install the reviewed weights, run `/health` and `/ready`,
and execute the real RVC/Demucs acceptance tests. GPU spending remains disabled
until explicit approval.
