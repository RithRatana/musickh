# Blockers and Risk Register

**Status:** Read-only findings, 2026-12-03.

| Risk/blocker | Impact | Required mitigation |
|---|---|---|
| VoxPocket revision, license, and dataset provenance unresolved | Speech cannot be released | Legal/model review and pinned revision |
| Training/reference recording rights unclear | Consent and commercial risk | Rights evidence, scope, expiry, revocation |
| Legacy FastAPI/RQ flow can own jobs | Duplicate authority and billing errors | Java-first migration and reconciliation |
| Dev mock adapters exist | False readiness | Runtime production fail-closed gates |
| Real RVC/UVR/Demucs worker/model readiness unverified | Cover cannot be declared operational | Controlled real-worker acceptance tests |
| Existing RVC model shape differs from speech profiles | Wrong asset access or UX | Separate resource types and authorization |
| R2 cleanup/retention needs end-to-end proof | Privacy and cost exposure | Idempotent lifecycle worker and audit |
| Source-audio rights and publishing policy incomplete | Copyright/abuse exposure | Policy gates and evidence capture |
| Provider lifecycle/cost controls unverified | Unbounded spend | Queue drain, idle timeout, max runtime, kill switch |
| Evaluation metrics are not calibrated | Misleading quality claims | Native Khmer blind tests and reproducible protocol |

## Real versus mock status

- RVC and Demucs/UVR have adapter and development mock paths; that is not proof of live production inference.
- The existing TTS boundary is Coqui-compatible/unconfigured, not a verified VoxPocket production service.
- ACE-Step is an existing separate integration and is intentionally unchanged.
- Java contains orchestration/usage foundations, but legacy compatibility ownership must be migrated before unified release.

## Release blockers

No release until legal/consent decisions, Java authority, real worker readiness, private artifact lifecycle, revocation handling, and benchmark evidence are complete.
