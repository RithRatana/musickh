# MusicKH AI — Copyright Compliance Remediation · Phase 1: Repository Audit

**Status:** READ-ONLY audit. No files, migrations, or databases were modified.
**Project root:** `/Users/rithpanharatana/rithratana-project/musickh-ai/`
**Git root verified:** matches project root.
**Date:** 2026-12-11
**Classification key:** VERIFIED · PARTIAL · MISSING · UNKNOWN

> Not legal advice. This report records what the repository *does* and *declares*. It does not assert that any model, checkpoint, dataset, or voice is copyright-cleared. Where the repo declares rights, that declaration is recorded as evidence, not as clearance.

---

## 0. Headline findings

1. **The four protected voices are currently `is_active = True` and `license_type = "authorized_original"`** with `owner_name = "MusicKH AI Studio"` — a self-declared authorization. No artifact in the repo (signed agreement, artist release, provenance record, checksum manifest linking the `.pth` to a licensed source) backs that claim. **Classification: PARTIAL (declared, un-evidenced).** Do not change these records (see §Critical Protected Voices).

2. **RVC conversion consent is enforced only in the API request path and is not persisted.** `ConversionJob.voice_authorization_confirmed` and `original_audio_rights_confirmed` and the entire `voice_model_authorizations` table exist in schema but are **never written** by `jobs.py` or `song_cover.py`. **Classification: PARTIAL.**

3. **The retry path force-sets `consent_confirmed=True`** without re-attestation (`jobs.py:563`). **Classification: MISSING** (re-attestation on retry).

4. **ACE-Step, Demucs, RVC, SoulX, Seed-VC, Matchering have no checked-in license/NOTICE and no dependency pin recording their version.** Only `matchering==2.0.6` (GPL-3.0) and `pyloudnorm` are pinned. Engines are called over HTTP to remote workers, so the engine version running in production is **not reproduced by the repo**. **Classification: UNKNOWN.**

5. **No customer-facing generation-time consent gate for text-to-music (ACE-Step) jobs.** Only RVC conversion has `consent_confirmed`. Music generation jobs (`generation_jobs`) carry no rights/consent/provenance fields. **Classification: MISSING.**

---

## 1. Verified existing protections

| # | Protection | Location | Class |
|---|---|---|---|
| 1.1 | Separate Admin vs. User auth domains, server-side RBAC | `apps/api/app/core/admin_rbac.py`, `apps/web/src/app/admin` | VERIFIED |
| 1.2 | RVC conversion requires `consent_confirmed` at submit | `apps/api/app/api/v1/jobs.py:201-202` | VERIFIED |
| 1.3 | Voice conversion restricted to `is_active` voice models | `jobs.py:207-211` | VERIFIED |
| 1.4 | Voice-model authorization schema exists (`VoiceModelAuthorization`, `attestation_text`, IP capture) | `apps/api/app/models/all_models.py:270-283` | PARTIAL (see §2.2) |
| 1.5 | Conversation-job rights flags exist in schema | `all_models.py:243-244` | PARTIAL (never populated) |
| 1.6 | Copyright & voice-owner consent policy page published | `apps/web/src/app/copyright/page.tsx` | PARTIAL (copy only; see §2.8) |
| 1.7 | Support form requires `privacy_consent` | `apps/api/app/api/v1/support.py:46,58` | VERIFIED (but is support-only, not rights) |
| 1.8 | Seed-VC / SoulX / ACE-Step integration docs record license gates | `docs/seed-vc-license-*.md`, `docs/soulx-singer-svc-integration.md`, `docs/ai-song-cover-engine-audit.md` | VERIFIED (documentation, not enforcement) |
| 1.9 | Startup refuses when AI provider not ready (`_enforce_ai_provider_ready`) | `jobs.py:261`, `jobs.py` RVC path | VERIFIED (operational, not rights) |
| 1.10 | Idempotency keys on jobs | `jobs.py` (`idempotency_key`) | VERIFIED |

---

## 2. Missing copyright protections

### 2.1 Protected voice authorization has no supporting evidence — PARTIAL
Rows in `apps/api/alembic/versions/0008_vast_authorized_voice_models.py:54-140` set `license_type="authorized_original"` and `owner_name="MusicKH AI Studio"` for all four voices. `license_type` is a free string (`all_models.py:174`, default `"authorized_original"`), so any value can be written without an attached document. There is no `rights_evidence_url`, `agreement_ref`, `expires_at`, or signer field on `VoiceModel`.

**Proposed:** additive migration adding `rights_evidence_ref`, `rights_verified_by`, `rights_verified_at`, `rights_expires_at` to `voice_models`; populate for the four protected voices from existing real agreements (requires user-supplied evidence). Do **not** alter the four existing rows' slug/name/is_active/license_type.

### 2.2 Consent flags declared but never written — MISSING
`voice_authorization_confirmed`, `original_audio_rights_confirmed` on `ConversionJob` and the whole `VoiceModelAuthorization` table are dead schema. `jobs.py` constructs `ConversionJob(...)` at ~line 222 without setting them; `song_cover.py` likewise. No `VoiceModelAuthorization` insert anywhere.

**Proposed:** on RVC/song-cover job creation, persist both flags from request and insert a `VoiceModelAuthorization` row with `attestation_text`, `ip_address`, `authorization_type`. Migration: none needed (columns exist).

### 2.3 Retry bypasses consent — MISSING
`jobs.py:563` sets `consent_confirmed=True` on retry without a fresh attestation.

**Proposed:** require `consent_confirmed` to be carried from the original stored job, or block retry if original rights flags were not persisted (depends on 2.2).

### 2.4 Generation (ACE-Step) has no consent/rights/provenance — MISSING
`generation_jobs` (`all_models.py:~178+`) has `prompt`, `engine_name` but no `rights_confirmed`, `provenance_json`, `engine_version`, `model_checksum`. A user can prompt "make a song in the style of [living artist]" with no attestation.

**Proposed:** additive columns + required `terms_accepted`/`original_prompt_attestation` at submit; store `engine_name`, `engine_version`, `model_id`, `model_checksum`, `prompt_hash` in `provenance_json`. Populate from `music-generation` readiness payload.

### 2.5 Upload validation is weak — PARTIAL/UNKNOWN
`library.py:193-230` `upload_file` records `original_filename` and `size_bytes` but the grep shows no MIME allow-list, magic-byte sniff, or explicit size cap surfaced in that handler. Need confirmation of validation in `storage.py`/`config.py`. If absent: users could upload non-audio or arbitrarily large files, and there is no `rights_confirmed`/`ownership_attested` flag on `uploaded_files`.

**Proposed:** enforce content-type allow-list + magic-byte check + max size in the upload handler; add `rights_confirmed`/`ownership_attested` per upload.

### 2.6 No takedown / DMCA intake in the backend — MISSING
The `/copyright` page describes a takedown procedure (copy only); there is no API endpoint, table, or admin workflow to receive a notice, freeze a generation, and remove a voice/model. `admin.py` has model management but no `takedown_requests` table found.

**Proposed:** add `takedown_requests` table + `POST /api/v1/copyright/takedown` (public) + admin review endpoints; allow toggling `is_active` (which exists) on a voice/model as the enforcement action; log to audit. This is the one place you *would* flip `is_active` — but only via explicit admin action after review, never on the four protected voices without approval.

### 2.7 Third-party engine licenses not recorded in repo — MISSING
No `THIRD_PARTY_NOTICES.md`, no checked-in licenses for ACE-Step (MIT declared, commercial terms "Pending" per `docs/ai-song-cover-engine-audit.md:55-58`), Demucs (MIT), RVC WebUI (MIT, model weights separate), SoulX (Apache-2.0 declared), Seed-VC (GPL-3.0, archived), Matchering (GPL-3.0, pinned `2.0.6`). GPL-3.0 obligations (Matchering worker image, any Seed-VC path) are noted in `ARCHITECTURE.md:125` but not tracked as a release gate artifact.

**Proposed:** add `THIRD_PARTY_NOTICES.md` and pin engine versions/images by digest in `docker-compose.*.yml` and worker Dockerfiles. Add a CI check that license doc exists per engine.

### 2.8 Customer consent/rights UI incomplete — PARTIAL
`/copyright` and `/terms` pages exist; need to confirm the upload/conversion/generation flows actually require an on-screen checkbox whose state is sent server-side (RVC does via `consent_confirmed`; generation does not).

**Proposed:** align each flow's UI checkbox with the server flag requirements in 2.2/2.4.

---

## 3. Models with verified commercial rights (as declared, un-cleared by legal)

| Engine / model | Declared license | Source evidence in repo | Class |
|---|---|---|---|
| Demucs (htdemucs) | MIT (project) | `docs/zero-shot-engine-evaluation.md`; weights not separately evidenced | VERIFIED (project) / UNKNOWN (weights) |
| RVC WebUI | MIT (project) | `docs/zero-shot-engine-evaluation.md:71` | VERIFIED (code) / UNKNOWN (per-model weights) |
| ACE-Step | MIT (repo) — commercial output terms *Pending* | `docs/ai-song-cover-engine-audit.md:55-58` | PARTIAL — do **not** claim copyright-free |
| SoulX-Singer-SVC | Apache-2.0 (publisher declaration) | `docs/soulx-singer-svc-integration.md:18` | PARTIAL (declared, transitive deps unreviewed) |

> None of these are "copyright-free on output." Two are declared-permissive; two need clause review.

---

## 4. Models with incomplete or unknown rights

| Engine / model | Status | Source |
|---|---|---|
| **Four protected RVC voices** (`keo-sarath`, `pen-ran`, `sinn-sisamouth`, `in-yeng`) | `authorized_original` declared; **no evidence artifact** | `0008_vast_authorized_voice_models.py:54-122` |
| Seed-VC (`seed-uvit-whisper-base`) | GPL-3.0, archived, **BLOCKED** | `docs/seed-vc-license-and-integration.md` |
| So-VITS-SVC | AGPL-3.0, archived, not recommended | `docs/zero-shot-engine-evaluation.md:72` |
| BS-RoFormer / UVR | No explicit ref found; UVR is separate project with its own license (often non-commercial / NC terms) | `schemas/common.py:88`, `admin.py:585` — **provenance UNKNOWN** |
| Matchering 2.0.6 | GPL-3.0 — worker-image distribution obligation | `ARCHITECTURE.md:125`; pinned in a requirements file |
| ACE-Step checkpoints | Weights provenance / training data | **UNKNOWN** |
| Demucs / SoulX / RVC weights | Per-checkpoint provenance | **UNKNOWN** |

**Critical:** BS-RoFormer/UVR licensing is often **non-commercial** depending on the fork used. The repo references `uvr` in the engine list (`admin_enterprise.py:384`) but shows no pinned package or license. This must be resolved before claiming commercial vocal separation.

---

## 5. Exact files/paths requiring changes (for Phase 2 — not yet touched)

| Area | File | Change type |
|---|---|---|
| Schema: voice rights evidence | `apps/api/app/models/all_models.py` (`VoiceModel`) | additive columns |
| Migration: voice rights evidence | new `alembic/versions/0010_*` | additive |
| Persist consent | `apps/api/app/api/v1/jobs.py` (RVC submit ~L200-235; retry L550-565) | logic |
| Persist consent | `apps/api/app/api/v1/song_cover.py` | logic |
| Generation provenance | `apps/api/app/api/v1/projects.py` + `generation_jobs` model | columns + logic |
| Upload validation | `apps/api/app/api/v1/library.py` (`upload_file` L193-230), `apps/api/app/services/storage.py` | logic |
| Takdown intake | new `apps/api/app/api/v1/copyright.py` + model + migration | new |
| Notices | new `THIRD_PARTY_NOTICES.md`; `apps/workers/requirements.txt`, worker Dockerfiles, `docker-compose*.yml` (pin digests) | docs/pins |
| Frontend consent UI | `apps/web/src/app/{create,voice-studio,separation,audio-*}`, `/copyright`, `/terms` | UI + form fields |
| Docs | `ARCHITECTURE.md`, `docs/security/`, `docs/audit/` | update |

---

## 6. Proposed implementation per issue (Phase 2 plan only)

- **2.1 / 4:** additive `voice_models` rights columns + admin UI to attach evidence; never mutate the four protected rows' existing fields.
- **2.2 / 2.3:** persist flags + `VoiceModelAuthorization` insert on RVC/song-cover; retry reads stored flags.
- **2.4:** `generation_jobs` consent + provenance columns; require attestation at submit.
- **2.5:** upload allow-list/magic/size + per-upload rights flags.
- **2.6:** takedown table + public endpoint + admin review; `is_active` toggle as enforcement (except protected voices).
- **2.7:** `THIRD_PARTY_NOTICES.md` + digest pinning + CI presence check.
- **2.8:** UI checkboxes bound to server flags for every flow.

---

## 7. Database / API migration risks

- **All proposed DB changes are additive columns/tables.** Do **not** run `downgrade()` on `0008` — it `DELETE`s the protected voice rows (`0008:176-184`). Treat 0008 as irreversible in production.
- `license_type` is free-text; adding a check-constraint would fail on existing values — validate in app layer instead or backfill first.
- Persisting consent on jobs changes the request→DB contract; frontend must send flags or requests will 400 (coordinate with UI change in 2.8).
- Generation-job changes affect the live path `apps/api → apps/workers/worker_runner.py`; test with RQ/Redis fallback before enabling.
- No changes to Payment; no shared-code extraction; Java/Python service isolation invariant preserved.

## 8. Tests & rollback

- **Tests (Phase 2):** unit tests for consent persistence, retry re-attestation, upload rejects non-audio/oversize, takedown freeze, migration up/down on a throwaway DB (never Neon), and that protected voice slugs stay byte-identical.
- **Rollback:** additive migrations reversible; disable new endpoints via flag; UI checkboxes are additive. Never run `alembic downgrade 0008`.
- **Isolation gate:** `npm run isolation:check` must stay green; `python:test` / `api:test` / `java:test` per root `package.json`.

---

## Critical Protected Voices — do not touch

The following four `voice_models` rows in `0008_vast_authorized_voice_models.py` MUST NOT be modified, deactivated, deleted, renamed, replaced, or have their licensing/database records changed without explicit user approval:
`keo-sarath.pth`, `pen-ran.pth`, `sinn-sisamouth.pth`, `in-yeng.pth`. Any Phase-2 work must treat them as immutable and add evidence *alongside*, never overwrite.

---

**STOP — awaiting authorization before any file or database modification.**
