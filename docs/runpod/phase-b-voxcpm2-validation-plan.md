# Phase B — VoxCPM2 Validation Plan

Date: 2026-12-03  
Status: **NOT TESTED — non-billable preparation only**

## Required test environment

Use a disposable, non-production RTX 5090 environment only after Phase C
approval. Record image digest, Ubuntu version, Python version, NVIDIA driver,
CUDA runtime, Torch/TorchAudio versions, VoxCPM commit, model revision, and
artifact checksums. Do not use production credentials, user data, or voice
samples.

## Static checks before GPU execution

1. Resolve and lock Python dependencies without downloading model weights.
2. Verify Torch/TorchAudio version pairing and `cu128` index selection.
3. Verify `python -c` import checks and `torch.cuda.is_available()` only on the
   approved GPU.
4. Verify device name, compute capability, free/total VRAM, and driver/runtime.
5. Verify the model path is explicit, checksum-pinned, and not fetched during a
   request.
6. Verify readiness remains false when the model is absent or CUDA is absent.

## Inference checks

- Generate speech from synthetic Khmer text.
- Confirm output is a playable WAV or approved lossless format.
- Confirm sample rate, channels, duration, and non-zero audio energy.
- Measure queue, model-load, inference, and end-to-end latency.
- Record peak allocated/reserved VRAM and process RSS.
- Repeat the same deterministic request and compare metadata/audio hashes;
  evaluate acceptable variation separately from exact determinism.
- Test empty, oversized, malformed, unsupported-language, deadline, duplicate,
  cancellation, and worker-restart requests.

## Security and lifecycle checks

- Internal authentication rejects missing, stale, replayed, and invalid requests.
- Idempotency returns one job and does not duplicate work or credits.
- Java owns status, credit settlement, retry count, cancellation, and R2
  authorization.
- Python has no direct operational database writes.
- Temporary files are removed on success, failure, cancellation, and timeout.
- R2 output is private and exposed only through authorized short-lived access.
- Logs contain no text samples, tokens, signed URLs, or secret values.

## Exit criteria

Phase B preparation passes only when the test plan is executable without
production access. Phase C hardware validation passes only when real RTX 5090
execution and Khmer human evaluation meet the acceptance report thresholds.
Until then, TTS remains unavailable.
