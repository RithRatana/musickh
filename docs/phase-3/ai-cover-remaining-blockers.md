# AI Song Cover — Remaining Blockers

Date: 2026-12-03

## Blocking Real AI readiness

1. A non-production RTX 4090 worker has not been provisioned or connected.
2. Reviewed, licensed RVC voice model weights and Demucs weights have not been
   installed on a worker.
3. The worker has not passed authenticated `/health` and `/ready` checks with
   real model-loading evidence.
4. No real source-song separation has passed.
5. No real RVC singing voice conversion has passed.
6. No real mixed cover has passed playback, timing, pitch, artifact, or storage
   acceptance tests.
7. No human/native-Khmer quality review has been completed.

## Non-blocking but required before a polished Admin test

- The stale official-tools registry test was updated and the full API suite now
  passes locally.
- Add browser coverage for KH/EN switching, upload errors, unavailable-worker
  state, job progress, cancellation, preview, and download.
- Add a non-production storage test for private R2 access, presigned URL expiry,
  artifact deletion/retention, and ownership isolation. This remains blocked
  without approved non-production storage credentials.
- Replace or formally isolate the GPU server stub; it must not be used as a
  readiness or inference claim until it reports real model revisions and has
  successful real inference evidence.
- Confirm the worker uses TLS/private networking, authenticated service calls,
  request-size limits, concurrency limits, cancellation, timeout, retry and
  temporary-file cleanup controls.
- Verify the selected voice models have documented owner consent and commercial
  usage permissions before enabling them for Admin testing.

## Required approval before future RTX 4090 Admin Real AI Test

- Explicit approval for a bounded, non-production GPU test window and spending
  limit.
- Approved worker image and reviewed RVC/Demucs model sources/licenses.
- Server-side worker URL and authentication secret configured without exposing
  values to the frontend or logs.
- Test-only authorized source audio and target voice model/reference material.
- Acceptance plan covering separation, RVC conversion, mixing, playback,
  timing/pitch preservation, Khmer listening review, storage privacy and credit
  accounting.

Until all of these are satisfied, the correct status is **BLOCKED for Real AI**,
even though local lifecycle/API development is usable.
