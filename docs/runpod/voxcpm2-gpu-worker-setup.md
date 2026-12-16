# VoxCPM2 RunPod GPU Worker Setup

Date: 2026-12-03  
Status: **Not provisioned — approval required**  
Environment: non-production only

## Current result

No RunPod Pod, Serverless endpoint, network volume, model download, or paid
resource was created. The user explicitly requires approval before billable
resources are started, and this checkout has no approved RunPod test allocation.

The worker cannot be called from this repository yet. There is no VoxCPM2
dependency, model artifact, worker image, or real Khmer inference result.

## Verified upstream requirements

The official VoxCPM repository identifies VoxCPM2 as the primary multilingual
TTS candidate and documents the project as Apache-2.0 licensed. Its published
setup requirements are Python 3.10–3.12, PyTorch 2.5+, and CUDA 12+. The
repository publishes an RTX 4090 performance reference, but that is not a
MusicKH acceptance result and does not establish the required peak VRAM for our
Khmer workload.

- [Official VoxCPM repository](https://github.com/OpenBMB/VoxCPM)
- [Official VoxCPM license](https://github.com/OpenBMB/VoxCPM/blob/main/LICENSE)

## Candidate GPU

The first non-production benchmark candidate is an RTX 4090 (24 GB VRAM),
because VoxCPM publishes an RTX 4090 reference and RunPod currently lists that
GPU with 24 GB VRAM. It is a test candidate, not an approved compatibility
decision. If model load or Khmer generation exceeds the available memory, move
the same immutable worker image to a 48 GB A40/L40S class GPU and record the
change in the test report.

## Required worker design

Create a separate non-production container under the existing Python AI
boundary. Do not extend `apps/workers/gpu_server_stub.py` with VoxCPM2; that
stub is an existing ACE-Step/RVC/Demucs legacy worker. Add a dedicated worker
service only after approval, following the standard `services/python/` layout:

```text
services/python/voxcpm-tts/
  app/{api,core,schemas,services,adapters}/
  tests/
  Dockerfile
  requirements.txt
```

The container must pin Python 3.11, a compatible CUDA 12 runtime, PyTorch 2.5+
or a later version proven compatible by the official VoxCPM install path, and a
specific VoxCPM commit/model revision with checksums. Models must be loaded
lazily and never downloaded during a user request.

Required endpoints:

- `GET /health`: process health only; no credentials or internal paths.
- `GET /ready`: CUDA, model revision, model-loaded state, disk, and memory
  readiness. Return non-ready until the real model is loaded.
- `POST /internal/v1/tts`: authenticated request with bounded Khmer text,
  explicit language, model revision, correlation ID, idempotency key, and an
  output artifact destination.
- `GET /internal/v1/jobs/{id}`: normalized progress/state.
- `POST /internal/v1/jobs/{id}/cancel`: authenticated cancellation.

The worker must use a bounded semaphore, request deadline, maximum text length,
maximum output duration, temporary-directory cleanup, structured redacted logs,
and explicit failure states. It must return sample rate, channels, codec,
duration, GPU name, peak VRAM, and inference time.

## RunPod configuration after approval

1. Create a clearly named non-production project/endpoint; do not reuse a
   production endpoint.
2. Build and scan the pinned worker image in CI.
3. Choose a queue-based Serverless endpoint for bounded inference, starting at
   zero workers with a low maximum worker count. Use a Pod only for image/model
   preparation and benchmark sessions.
4. Inject only server-side secrets through RunPod secret/environment facilities.
   Never put RunPod API keys in the image, frontend, request body, or logs.
5. Keep R2 private. Use scoped, short-lived artifact access or a backend-owned
   upload path; never persist audio on container disk.
6. Restrict ingress to authenticated internal calls with mTLS or timestamped
   HMAC, correlation ID, idempotency key, and request hash.
7. Configure hard execution timeout, queue timeout, retry limit, concurrency,
   spend alert, and maximum daily spend before accepting any job.
8. Run the acceptance test only with synthetic Khmer text and no production
   users, voice samples, credentials, or database records.
9. Stop/delete the temporary resource immediately after evidence is collected.

## Backend integration boundary

Java remains authoritative for authentication, authorization, consent, credits,
job lifecycle, retries, cancellation, timeout recovery, and history. The
Python/RunPod worker performs inference and returns artifact metadata only. The
frontend is out of scope for Phase A and must remain fail-closed.

RunPod API calls must be isolated behind a provider adapter so another GPU
provider can replace RunPod without changing job or domain models. The existing
`RunPodPodAdapter` is an audit reference only; it does not implement this
VoxCPM2 Serverless contract.

## Security gate

TTS must remain unavailable until `/ready` is healthy, real Khmer audio is
generated, no secret appears in logs, invalid/oversized/unauthenticated/
duplicate/timed-out/cancelled requests are tested, GPU memory and latency are
recorded, and the output is playable through the private artifact path.

## Sources

- [RunPod Serverless endpoint documentation](https://github.com/runpod/docs/blob/main/serverless/endpoints/overview.mdx)
- [RunPod pricing](https://www.runpod.io/pricing)
- [MusicKH AI architecture](../../ARCHITECTURE.md)
- [TTS readiness audit](../audit/voice-studio-tts-readiness.md)
