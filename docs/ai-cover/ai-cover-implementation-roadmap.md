# AI Cover Studio Implementation Roadmap

Date: 2026-12-03  
Status: Roadmap only; implementation requires separate approval

## Phase 0 — policy and legal gate

- Define source-recording rights, target-voice authorization, publishing,
  sharing, and redistribution scopes.
- Review RVC, RMVPE, UVR/Demucs, model checkpoints, indexes, and datasets for
  commercial use and redistribution.
- Approve retention, deletion, abuse, quarantine, and emergency-disable policy.

## Phase 1 — Java-owned contracts

- Define cover job, artifact lineage, authorization, credit, status, retry,
  cancellation, and event contracts.
- Add provider-neutral worker dispatch and reconciliation.
- Preserve existing FastAPI compatibility behavior during a tested strangler
  migration; do not create a second authority.

## Phase 2 — input and authorization foundation

- Add cover-specific source validation and quality checks.
- Bind source-rights and target-model consent to the job.
- Enforce model version, ownership, visibility, quotas, and credits in Java.
- Add private R2 lineage and lifecycle controls.

## Phase 3 — pipeline hardening

- Reuse existing UVR/Demucs separation and RVC conversion services.
- Verify RMVPE configuration and benchmark it without changing existing workers.
- Add cleanup, mix, WAV/MP3 export, output validation, and cancellation cleanup.
- Ensure non-mock readiness and fail-closed worker behavior.

## Phase 4 — quality and release gate

- Run objective identity, melody, F0, timing, Khmer pronunciation, artifact,
  latency, and GPU-memory tests.
- Run blinded native Khmer listening tests.
- Add model/version promotion, rollback, audit, and admin controls.
- Enable only after legal, security, reliability, and quality gates pass.

## Dependencies and risks

- Real authorized model weights and GPU worker availability.
- Java migration without split job/credit state.
- Consent and dataset provenance for target voices.
- RMVPE/runtime compatibility and extraction errors.
- Separation artifacts contaminating identity and pitch metrics.
- Storage cleanup failures leaving sensitive voice material.
- Quality metrics that measure intelligibility but miss singer identity.

## Rollback

Implementation must be additive and feature-flagged. Disable the cover capability
at the Java policy boundary, stop new dispatches, allow authorized jobs to
terminate or cancel, preserve audit records, and leave existing RVC/Demucs/ACE-
Step workers untouched.
