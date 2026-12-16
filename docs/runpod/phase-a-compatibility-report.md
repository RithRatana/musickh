# Phase A — RTX 5090 Compatibility Report

Date: 2026-12-03  
Status: **Unverified; no RTX 5090 inference test performed**

## Verified upstream facts

The official VoxCPM project is Apache-2.0 licensed. Its package metadata
requires Python `>=3.10` and declares `torch>=2.5.0` and `torchaudio>=2.5.0`.
The official project documentation describes VoxCPM2 as supporting Khmer and
publishes CUDA/Python setup requirements. These facts do not prove this
repository’s target combination works.

- [VoxCPM repository](https://github.com/OpenBMB/VoxCPM)
- [VoxCPM package metadata](https://github.com/OpenBMB/VoxCPM/blob/main/pyproject.toml)
- [VoxCPM license](https://github.com/OpenBMB/VoxCPM/blob/main/LICENSE)

## Requested matrix

| Component | Finding | Decision |
|---|---|---|
| RTX 5090, 32 GB | RunPod lists the GPU as Blackwell with 32 GB; no MusicKH worker test exists | Candidate only; verify `nvidia-smi`, CUDA visibility, model load, peak VRAM, and audio generation on the actual allocated card |
| PyTorch 2.8.0 | Official PyTorch 2.8 installation page lists CUDA 12.6, 12.8, and 12.9 wheels; it does not list a CUDA 13.2 wheel | Use the official CUDA 12.8 wheel as the first candidate; do not call 2.8 + cu132 verified |
| CUDA 13.2 | NVIDIA’s CUDA 13.2 Linux guide lists Ubuntu 24.04 LTS as supported | OS/toolkit support is verified by NVIDIA, not PyTorch/VoxCPM end-to-end support |
| Ubuntu 24.04 | Supported by NVIDIA CUDA 13.2 documentation | Candidate base OS; still requires driver/container validation |
| VoxCPM2 on this matrix | No actual RTX 5090 inference performed | Unverified and fail-closed |

PyTorch’s official 2.8 matrix is the decisive gap: it does not provide a
published `cu132` installation target. PyTorch 2.7 officially introduced
Blackwell support with CUDA 12.8 wheels, making a PyTorch 2.8 + CUDA 12.8
candidate more defensible than 2.8 + CUDA 13.2. This remains untested with
VoxCPM2 on an RTX 5090.

### Recommended candidate stack for the first real test

- Ubuntu 24.04 LTS, x86_64.
- Python 3.11.
- NVIDIA driver compatible with CUDA 12.8 and the selected RunPod image.
- CUDA 12.8 runtime/container.
- PyTorch 2.8.0 and torchaudio 2.8.0 from the official `cu128` index.
- Current VoxCPM package pinned to a reviewed commit/model revision.

This is a test candidate, not a compatibility claim. The RTX 5090, VoxCPM2
model load, Khmer generation, output validity, and memory profile still require
actual hardware evidence.

- [PyTorch 2.8 installation matrix](https://pytorch.org/get-started/previous-versions/)
- [PyTorch 2.7 Blackwell support announcement](https://pytorch.org/blog/pytorch-2-7/)
- [NVIDIA CUDA 13.2 Linux guide](https://docs.nvidia.com/cuda/archive/13.2.1/cuda-installation-guide-linux/index.html)
- [RunPod RTX 5090 specifications](https://www.runpod.io/gpu-models/rtx-5090)

## Verification gate on real hardware

Before any TTS availability change, the isolated worker must pass:

```text
nvidia-smi
python -c "import torch; print(torch.__version__, torch.version.cuda, torch.cuda.get_device_name(0)); print(torch.cuda.is_available())"
```

Then verify model load, Khmer generation, playable output, output sample rate,
peak VRAM, latency, repeated generation, invalid-input handling, cancellation,
and cleanup. These commands are a future test procedure only; they were not run
against an RTX 5090 in this phase.

## Current repository evidence

- No VoxCPM2 dependency or weights are present locally.
- No dedicated VoxCPM2 service exists.
- Existing RunPod support is a legacy Pod adapter and is not a VoxCPM2 test.
- Existing development paths can select mock GPU/audio behavior.
- No production or non-production RTX 5090 endpoint is configured.

## Conclusion

The requested RTX 5090 + PyTorch 2.8.0 + CUDA 13.2 + Ubuntu 24.04 matrix is
**not verified**. The safe preparation target is an immutable worker image with
the matrix recorded as an experiment, while keeping TTS disabled until actual
GPU evidence exists.
