# Protected Voice Rights-Evidence Registry — MusicKH AI

> **IMMUTABLE RECORD — READ ONLY.** This register documents the four protected
> voices exactly as they exist in the database today. It does NOT modify,
> deactivate, rename, replace, or re-license any model. No checkpoints, permissions
> or active status are changed by this document.
>
> **No authority is fabricated here.** The database declares each voice as
> `license_type="authorized_original"` with `owner_name="MusicKH AI Studio"`.
> That is a self-asserted declaration, not proof. The **evidence** column below
> records whether a supporting document is present in the repo — for all four
> it is `UNKNOWN`/absent and must be supplied by MusicKH AI's legal owner.
>
> Last updated: 2026-12-11

## Authoritative source of the DB records
`apps/api/alembic/versions/0008_vast_authorized_voice_models.py` (rows at
`upgrade()`), renamed by `0009_name_real_rvc_voice_models.py`. **Never run
`downgrade` on 0008 or 0009** — 0008's `downgrade()` deletes these rows.

## Registry

### 1. Keo Sarath — `keo-sarath.pth`
| Field | Value |
|---|---|
| Display name (km) | កែវ សារ៉ាត់ |
| Slug | `authorized-khmer-male-rvc-v2` |
| Voice model ID | `0f2a6bf3-8ca4-4cc6-8df8-6da6cdd86501` |
| Model type | `rvc_v2` |
| model_path | `models/rvc/keo-sarath.pth` (on GPU worker) |
| index_path | `models/rvc/keo-sarath.index` |
| license_type (DB) | `authorized_original` |
| owner_name (DB) | MusicKH AI Studio |
| is_active (DB) | true — **do not change** |
| Documented evidence ref | **UNKNOWN — none committed** |
| Checkpoint SHA-256 | **UNKNOWN** |
| Training-data provenance | **UNKNOWN** |
| Consent/release on file | **UNKNOWN** — requires signed agreement, stored off-repo |

### 2. Pen Ran — `pen-ran.pth`
| Field | Value |
|---|---|
| Display name (km) | ប៉ែន រ៉ន |
| Slug | `authorized-khmer-female-rvc-v2` |
| Voice model ID | `6e7c9e11-b1de-4b8f-8b9b-7bd1a8cbb002` |
| Model type | `rvc_v2` |
| model_path | `models/rvc/pen-ran.pth` |
| index_path | `models/rvc/pen-ran.index` |
| license_type (DB) | `authorized_original` |
| owner_name (DB) | MusicKH AI Studio |
| is_active (DB) | true — **do not change** |
| Documented evidence ref | **UNKNOWN — none committed** |
| Checkpoint SHA-256 | **UNKNOWN** |
| Training-data provenance | **UNKNOWN** |
| Consent/release on file | **UNKNOWN** — requires signed agreement |

### 3. Sinn Sisamouth — `sinn-sisamouth.pth`
| Field | Value |
|---|---|
| Display name (km) | ស៊ីន ស៊ីសាមុត |
| Slug | `authorized-khmer-classic-rvc-v2` |
| Voice model ID | `c3d2a2d8-2c27-4e92-b2b5-1b79b0b2b003` |
| Model type | `rvc_v2` |
| model_path | `models/rvc/sinn-sisamouth.pth` |
| index_path | `models/rvc/sinn-sisamouth.index` |
| license_type (DB) | `authorized_original` |
| owner_name (DB) | MusicKH AI Studio |
| is_active (DB) | true — **do not change** |
| Documented evidence ref | **UNKNOWN — none committed** |
| Checkpoint SHA-256 | **UNKNOWN** |
| Training-data provenance | **UNKNOWN** |
| Consent/release on file | **UNKNOWN** — requires signed agreement / estate release |

> Note: Sinn Sisamouth is a historical (deceased) artist. Authorization would
> normally come from an estate or rights holder — obtain documented evidence.

### 4. In Yeng — `in-yeng.pth`
| Field | Value |
|---|---|
| Display name (km) | អ៊ិន យ៉េន |
| Slug | `authorized-khmer-vocalist-rvc-v2` |
| Voice model ID | `f1c2db25-4e4f-4d1a-99c8-0e744f7a4004` |
| Model type | `rvc_v2` |
| model_path | `models/rvc/in-yeng.pth` |
| index_path | `models/rvc/in-yeng.index` |
| license_type (DB) | `authorized_original` |
| owner_name (DB) | MusicKH AI Studio |
| is_active (DB) | true — **do not change** |
| Documented evidence ref | **UNKNOWN — none committed** |
| Checkpoint SHA-256 | **UNKNOWN** |
| Training-data provenance | **UNKNOWN** |
| Consent/release on file | **UNKNOWN** — requires signed agreement |

## Enforcement in code (already in place)
- These four slugs are hard-blocked from takedown deactivation in
  `apps/api/app/api/v1/copyright.py` (`PROTECTED_VOICE_SLUGS`, `PROTECTED_VOICE_PATHS`).
- RVC conversion requires persisted, server-validated consent + rights confirmation
  and writes a `VoiceModelAuthorization` attestation per job (`jobs.py`).

## Outstanding legal evidence (blockers)
For each voice: (a) signed release/estate authorization; (b) checkpoint
SHA-256 and source; (c) training-data provenance and consent for the recorded
material; (d) permission scope (commercial generation, distribution, duration).
All four are `UNKNOWN` until such documents are supplied. None can be
fabricated or inferred from the repository.
