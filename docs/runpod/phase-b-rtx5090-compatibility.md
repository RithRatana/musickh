# Phase B — RTX 5090 and VoxCPM2 Compatibility

Date: 2026-12-03  
Status: **PARTIAL — static compatibility only; hardware not tested**

## Scope and inspected architecture

Inspected the existing `apps/` FastAPI monolith/worker path, `services/python/`
AI services, `services/java/` orchestration/security/budget boundaries, Redis/
RabbitMQ queue contracts, R2 storage adapter, RunPod adapter, GPU stub, Docker
files, and Phase A RunPod/VoxCPM documents.

The correct future location is a new isolated `services/python/voxcpm-tts/`
service. It must not be added to `apps/workers/gpu_server_stub.py` or replace
`services/python/voice-conversion`. Java remains authoritative for identity,
authorization, credits, billing, job state, retries, cancellation, and storage
authorization.

## Compatibility evidence

| Area | Status | Evidence / limitation |
|---|---|---|
| RTX 5090 architecture | PASS (documented) | NVIDIA lists GeForce RTX 5090 under Blackwell compute capability 12.0. This is not an execution test. |
| RTX 5090 VRAM | PASS (provider listing) | RunPod lists 32 GB; actual allocated hardware was not inspected. |
| PyTorch 2.8 + CUDA 12.8 | PARTIAL | PyTorch publishes a 2.8.0 `cu128` wheel and PyTorch 2.7 officially introduced Blackwell support with CUDA 12.8. VoxCPM2 on RTX 5090 remains untested. |
| PyTorch 2.8 + CUDA 13.2 | FAIL for proposed baseline | PyTorch’s official 2.8 matrix does not publish a `cu132` wheel. Do not use this as the first stack. |
| Python 3.11 | PASS (dependency constraint) | VoxCPM package metadata supports Python >=3.10 and its classifiers include 3.10/3.11. |
| torchaudio 2.8.0 | PASS (version pairing) | Official torchaudio matrix pairs torchaudio 2.8.0 with PyTorch 2.8 and supports Python 3.11. CUDA runtime compatibility still needs hardware validation. |
| Ubuntu 24.04 | PASS (CUDA OS support) | NVIDIA CUDA 13.2 documentation lists Ubuntu 24.04; the proposed CUDA 12.8 container/driver pairing still requires the selected image to be tested. |
| VoxCPM2 requirements | PASS (static) | Official package declares torch/torchaudio >=2.5; upstream documents Python/CUDA requirements and Khmer support. |
| VoxCPM2 license | PASS (documented) | Official repository/package declares Apache-2.0. Model revision/license must be recorded with the selected artifact. |
| Real RTX 5090 inference | NOT TESTED | No GPU resources or model weights were used. |
| Real Khmer TTS quality | NOT TESTED | No audio was generated or human-evaluated. |

## Candidate stack

The most defensible first controlled test is:

```text
Ubuntu 24.04 x86_64
Python 3.11
NVIDIA driver compatible with CUDA 12.8
CUDA 12.8 runtime/container
torch==2.8.0 + torchaudio==2.8.0 from the official cu128 index
VoxCPM pinned to a reviewed commit and model revision
```

This stack is suitable for a controlled real-GPU experiment, not production
approval. It must pass model load, CUDA kernel execution, VRAM, audio, latency,
and Khmer human-evaluation gates before TTS can be enabled.

## Static findings

- VoxCPM package metadata lists dependencies including Torch, TorchAudio,
  TorchCodec, Transformers, ModelScope, Hugging Face Hub, SoundFile, Librosa,
  and related speech/data packages.
- TorchAudio 2.8 is entering maintenance; its I/O APIs are transitioning toward
  TorchCodec. The future worker should prefer the documented TorchCodec path for
  decoding/encoding rather than expanding deprecated `torchaudio.io` usage.
- No official VoxCPM model-weight byte size was accepted from this audit. No
  weights were downloaded.
- Public model access may use ModelScope/Hugging Face tooling, but credentials,
  tokens, and private model access were not tested or configured.
- Minimum VRAM/RAM for VoxCPM2 on this exact workload is not officially fixed in
  the repository; 32 GB RTX 5090 suitability remains an empirical question.

## Sources

- [NVIDIA GPU compute capability table](https://developer.nvidia.com/cuda/gpus)
- [PyTorch 2.8 installation matrix](https://pytorch.org/get-started/previous-versions/)
- [PyTorch Blackwell support announcement](https://pytorch.org/blog/pytorch-2-7/)
- [TorchAudio 2.8 installation and compatibility](https://docs.pytorch.org/audio/2.8/installation.html)
- [NVIDIA CUDA 13.2 Linux guide](https://docs.nvidia.com/cuda/archive/13.2.1/cuda-installation-guide-linux/index.html)
- [VoxCPM repository](https://github.com/OpenBMB/VoxCPM)
- [VoxCPM package metadata](https://github.com/OpenBMB/VoxCPM/blob/main/pyproject.toml)
- [RunPod RTX 5090 listing](https://www.runpod.io/gpu-models/rtx-5090)
