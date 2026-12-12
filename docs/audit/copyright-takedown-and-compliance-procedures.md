# MusicKH AI — Copyright Takedown Procedures, Commercial-Use Limitations & Legal Evidence Register

**Date:** 2026-12-11
**Scope:** End-to-end copyright compliance procedures, commercial-use limitations, and outstanding external legal evidence register for MusicKH AI.
**Related Documents:**
- Phase 1 Audit: [`docs/audit/copyright-compliance-remediation-phase1.md`](./copyright-compliance-remediation-phase1.md)
- Model & Checkpoint License Register: [`docs/audit/model-license-verification-register.md`](./model-license-verification-register.md)
- Protected Voice Rights Registry: [`docs/audit/protected-voice-rights-registry.md`](./protected-voice-rights-registry.md)
- Third-Party Notices: [`THIRD_PARTY_NOTICES.md`](../../THIRD_PARTY_NOTICES.md)

> **Not legal advice.** This document describes implemented technical controls and records outstanding external legal blockers honestly. MusicKH AI must **never** claim outputs are "100% copyright-free" or guaranteed immune from YouTube Content ID or third-party rights claims.

---

## 1. Copyright Protection Controls (Implemented & Verified)

| Control | Implementation | Verification |
|---|---|---|
| RVC consent persistence | `ConversionJob.voice_authorization_confirmed`, `ConversionJob.original_audio_rights_confirmed`, and `VoiceModelAuthorization` row written in `apps/api/app/api/v1/jobs.py` | `tests/api/test_phase2_consent_takedown.py` |
| Retry re-attestation | `POST /api/v1/jobs/rvc/{job_id}/retry` rejects missing or `false` fresh consent; records new `VoiceModelAuthorization` when confirmed | `tests/api/test_phase2_consent_takedown.py` |
| ACE-Step generation consent & provenance | `POST /api/v1/jobs/music` requires `copyright_consent_confirmed=true`, stores SHA-256 `prompt_hash`, `engine_slug`, and `consent_recorded_at` in `settings_json.provenance`; composer UI requires explicit checkbox (`apps/web/src/app/create/page.tsx`) | `tests/api/test_phase2_consent_takedown.py`, `apps/web/tests/copyright-review-ui.test.mjs` |
| Secure file upload & download | `validate_upload_file` enforces filename sanitization, MIME/content validation, and size limits (`apps/api/app/api/v1/library.py`); signed download URLs are strictly ownership-scoped | `tests/api/test_storage_queue_gpu.py`, `tests/api/test_mix_master_jobs.py` |
| Public takedown intake | `POST /api/v1/copyright/takedown` accepts notices without customer auth and requires `good_faith_confirmed=true`; persists to `takedown_requests` (`alembic/versions/0010_takedown_requests.py`) | `tests/api/test_phase2_consent_takedown.py` |
| Admin review & audit logging | `GET /api/v1/admin/copyright/takedowns` and `POST /api/v1/admin/copyright/takedowns/{id}/review` require `require_admin` + `verify_csrf`, write `AuditLog(action="copyright.takedown_review")`, and hard-block deactivation of the four protected voices | `tests/api/test_phase2_consent_takedown.py` |
| Admin `/copyright` UI | Dedicated component `apps/web/src/components/admin/copyright-review/CopyrightReviewView.tsx` + `CopyrightReviewView.module.css`, routed via `/admin/copyright` and `/copyright` on the Admin host through authenticated Admin middleware | `apps/web/tests/copyright-review-ui.test.mjs` |

---

## 2. Copyright Takedown Procedures

1. **Intake (Public):**
   - Rights holders submit a notice via `/copyright` or `POST /api/v1/copyright/takedown` with `reporter_name`, `reporter_email`, `target_type` (`voice_model`, `generated_output`, `job`, `other`), `target_reference`, `claim`, and `good_faith_confirmed: true`.
   - Notices are stored with initial status `received`. **No voice model or user content is deactivated automatically.**
2. **Admin Triage & Review (`/admin/copyright` or `/copyright` on Admin host):**
   - Only authenticated Admin accounts (`require_admin`, separate Admin session + CSRF) can view or review notices. Customer sessions receive `403 Forbidden`.
   - Admins filter/search notices by status (`received`, `under_review`, `actioned`, `rejected`, `all`) and inspect reporter details, target reference, claim statement, and prior review timestamps.
3. **Decision & Enforcement:**
   - **Under Review (`under_review`):** Records internal review notes while evidence is verified.
   - **Approve (`actioned`):** Records decision and optional non-protected voice-model deactivation (`deactivate_voice_model_id`). Every review writes an immutable `AuditLog` entry (`copyright.takedown_review`).
   - **Reject (`rejected`):** Records rejection rationale in `review_notes` without modifying any model.
4. **Protected-Voice Immutability Rule:**
   - The four protected voices (`keo-sarath.pth`, `pen-ran.pth`, `sinn-sisamouth.pth`, `in-yeng.pth`) are hard-blocked server-side (`HTTP 403`) and flagged in the Admin UI (`Protected Voice`). Any dispute involving these four voices requires off-band legal owner review and explicit authorization.

---

## 3. Commercial-Use Limitations

- **No "Copyright-Free" Claims:** MusicKH AI must not market generated songs, covers, or converted vocals as "100% copyright-free" or guaranteed exempt from YouTube Content ID, DSP fingerprinting, or third-party claims.
- **ACE-Step Commercial Output Terms (`UNKNOWN`):** Commercial output distribution rights for ACE-Step 1.5 remain `Pending Review` until upstream commercial-terms clarification (`ACE-Music/ACE-Step-1.5/discussions/1256`) is resolved.
- **UVR / BS-RoFormer Separation (`UNKNOWN` / `BLOCKED`):** Commercial vocal-separation claims are blocked until the exact license for `model_bs_roformer_ep_317_sdr_12.9755.ckpt` is verified and the unpinned `uvr` label is resolved.
- **GPL-3.0 Worker Obligations (`Matchering 2.0.6`, `Seed-VC`, `FFmpeg`):**
  - `Seed-VC` is **BLOCKED** for commercial production.
  - `Matchering 2.0.6` (GPL-3.0) requires notice and source-offer compliance if worker container images are distributed.
  - `FFmpeg` build flags (`ffmpeg -buildconf`) must be captured per container image to confirm LGPL vs GPL obligations.
- **User Responsibility:** Users must attest to owning or holding rights to uploaded source audio and authorized voice usage before every RVC job, retry, and music generation job.

---

## 4. Outstanding External Legal Evidence Register

All items below cannot be resolved purely in code and require external legal or operational artifacts from MusicKH AI's owner:

| ID | Blocker | Current Status | Required External Evidence |
|---|---|---|---|
| LE-01 | ACE-Step 1.5 commercial output & monetization terms | `UNKNOWN` | Written confirmation or resolved official license clarification (`ACE-Music/ACE-Step-1.5/discussions/1256`) |
| LE-02 | BS-RoFormer checkpoint (`model_bs_roformer_ep_317_sdr_12.9755.ckpt`) & `uvr` label | `UNKNOWN` / `BLOCKED` | Official checkpoint source URL, verified commercial license, and SHA-256 digest; remove or pin `uvr` fork |
| LE-03 | FFmpeg container build licenses | `UNKNOWN` | Captured `ffmpeg -version` and `ffmpeg -buildconf` output from built API, worker, and GPU Docker images |
| LE-04 | AI checkpoint SHA-256 digests & dataset provenance | `UNKNOWN` | Real SHA-256 checksums, source URLs, and dataset provenance for ACE-Step, Demucs, RVC (`hubert_base`, `rmvpe.pt`), BS-RoFormer, and SoulX weights |
| LE-05 | Four protected Khmer voice agreements (`keo-sarath`, `pen-ran`, `sinn-sisamouth`, `in-yeng`) | `UNKNOWN` (DB records immutable) | Signed off-repo artist/estate release agreements, permission scope, and checkpoint SHA-256 manifests |
| LE-06 | SoulX-Singer-SVC transitive dependencies | `UNKNOWN` | Full license inventory of `/opt/soulx-singer/requirements.txt` before enabling `SOULX_ENABLED=true` |
| LE-07 | GPL-3.0 distribution compliance package | `PARTIAL` | Written source-offer & notice bundle for `Matchering 2.0.6` (and GPL-linked FFmpeg if applicable) before distributing worker images |
