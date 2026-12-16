# VoxCPM2 RunPod GPU Worker Test Report

Date: 2026-12-03  
Status: **Blocked — no billable resource approval**

## Execution summary

No RunPod GPU worker was created or started. Therefore no real VoxCPM2
inference was executed, no Khmer audio was generated, and no audio metadata can
honestly be reported.

This is an intentional stop, not a passing test. The completion condition —
real playable Khmer speech generated on RunPod — has not been met.

## Acceptance matrix

| Check | Result | Evidence |
|---|---|---|
| Python/CUDA/PyTorch runtime on RunPod | Not run | No worker provisioned |
| VoxCPM2 model load | Not run | No dependency or weights in repository |
| Khmer text input | Not run | No inference endpoint |
| Real generated audio | Not run | No output exists |
| Playability | Not run | No output exists |
| Sample rate/format | Not run | No output exists |
| Latency | Not measured | No GPU execution |
| Peak GPU memory | Not measured | No GPU execution |
| Repeat generation consistency | Not run | No GPU execution |
| Invalid-input handling | Not run | Worker endpoint does not exist |
| Authenticated service call | Not run | No endpoint/secret configured |
| R2 artifact storage | Not run | No approved staging storage path |

## Required test procedure after approval

Use a synthetic Khmer sentence only, for example:

```text
សួស្តី ពិភពលោក។ នេះជាការសាកល្បងសំឡេងខ្មែររបស់ MusicKH AI។
```

Record, without user data or secrets:

- model revision and container digest;
- Python, PyTorch, CUDA, driver, and GPU model;
- text language and character count;
- request ID and job state transitions;
- wall-clock, queue, model-load, and inference latency;
- peak allocated/reserved GPU memory;
- output MIME type, sample rate, channels, duration, and byte size;
- SHA-256 of the test artifact;
- `ffprobe`/decoder validation and a manual playback check;
- repeated-output success/failure and deterministic settings;
- invalid/oversized/unauthenticated request responses;
- retry, timeout, cancellation, and worker restart behavior.

The report must link to no public audio URL. Keep any temporary artifact in the
approved non-production private storage location and delete it after review.

## Current repository checks

- `voxcpm` package: not installed locally.
- PyTorch: not installed in the local environment used for this audit.
- RunPod worker URL: not configured for a real remote worker.
- Current development GPU mode: mock.
- Existing voice-service tests pass, but they do not prove VoxCPM2 inference.

## Gate decision

**TTS remains fail-closed.** No frontend, route, availability flag, production
credential, production database, or deployment was changed.
