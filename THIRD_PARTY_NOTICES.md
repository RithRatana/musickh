# Third-Party Notices — MusicKH AI

> **Status:** Living document. Records the third-party engines and dependencies
> MusicKH AI relies on, the licenses declared by upstream publishers, and what
> remains **unverified**. A declared upstream license is **not** clearance for
> commercial use of a specific checkpoint, dataset, or voice. Do not claim any
> output is "copyright-free."

Last reviewed: 2026-12-11 (Phase 2 remediation). See
`docs/audit/copyright-compliance-remediation-phase1.md`.

**Detailed per-engine verification:** see `docs/audit/model-license-verification-register.md`
(versions, source URLs, checksums, dataset provenance — UNKNOWN items flagged).
**Protected voice evidence:** see `docs/audit/protected-voice-rights-registry.md`.
**Takedown procedures, commercial limitations & legal blockers:** see `docs/audit/copyright-takedown-and-compliance-procedures.md`.

## AI / Audio Engines

| Engine | Declared upstream license | Evidence in repo | Verification status |
|---|---|---|---|
| **ACE-Step** (music generation) | MIT (repository) | `docs/ai-song-cover-engine-audit.md`, `services/python/music-generation/app/adapters/engine_adapter.py` (`acestep-v15-turbo`, code `dce621408bee8c31b4fcf4811682eb9359e1bc94`, model `19671f406d603126926c1b7e2adc169acbcade22`) | **PARTIAL** — official commercial-output terms remain *Pending* (`discussions/1256`); checkpoint SHA-256 & training-data provenance **UNKNOWN** |
| **Demucs** (`htdemucs`, vocal separation) | MIT (project) | `apps/workers/Dockerfile.gpu` (`demucs==4.0.1`, `955717e8-8726e21a.th`), `docs/zero-shot-engine-evaluation.md` | **PARTIAL** — full checkpoint SHA-256 & weights provenance **UNKNOWN** |
| **UVR / BS-RoFormer** (separation) | Wrapper `audio-separator==0.49.1` (MIT declared); checkpoint/UVR fork license **UNKNOWN** | `apps/workers/Dockerfile.gpu` (`audio-separator==0.49.1`, `model_bs_roformer_ep_317_sdr_12.9755.ckpt`); standalone `uvr` label in `admin_enterprise.py` | **UNKNOWN** — checkpoint license & SHA-256 unverified; standalone `uvr` fork unpinned (**BLOCKED** for commercial separation claims) |
| **RVC WebUI** (voice conversion) | MIT (project) | `apps/workers/Dockerfile.gpu` (`81eed5e8f68b6bed1789f682fe78cdd324495afc`), `docs/zero-shot-engine-evaluation.md` | **PARTIAL** — `hubert_base`, `rmvpe.pt`, and per-model `.pth` weights SHA-256/rights are **UNKNOWN** |
| **SoulX-Singer-SVC** | Apache-2.0 (publisher declaration for code + weights) | `apps/workers/Dockerfile.gpu` (`81aeb3ae772c70093c3de74dc23c92d983801ae4`), `docs/soulx-singer-svc-integration.md` | **PARTIAL** — checkpoints excluded (`SOULX_ENABLED=false`); SHA-256 & transitive dependency licenses **UNKNOWN** |
| **Seed-VC** | GPL-3.0; repository archived | `docs/seed-vc-license-and-integration.md` | **BLOCKED** for commercial production pending legal review |
| **Matchering** | GPL-3.0 | pinned `matchering==2.0.6` (`apps/workers/requirements.txt`) | **PARTIAL** — GPL-3.0 imposes worker-image distribution obligations (`ARCHITECTURE.md`) |
| **pyloudnorm** | MIT | pinned `pyloudnorm==0.1.1` (`apps/workers/requirements.txt`) | VERIFIED (dependency pin) |
| **FFmpeg** | LGPL/GPL depending on build (Debian/Ubuntu `apt` packages typically `--enable-gpl`) | `apps/api/Dockerfile` & `apps/workers/Dockerfile` (Debian Bookworm `ffmpeg 5.x`), `apps/workers/Dockerfile.gpu` (Ubuntu 24.04 `apt`) | **UNKNOWN** — exact `ffmpeg -buildconf` output & linked codecs not yet recorded per container image |

## Voice Models (protected and otherwise)

The four protected RVC voices (`keo-sarath`, `pen-ran`, `sinn-sisamouth`,
`in-yeng`) are recorded in the database with `license_type="authorized_original"`.
**No signed agreement, artist release, or provenance record is committed to this
repository.** The rights declaration is self-asserted and must be backed by
an off-repo evidence artifact owned by MusicKH AI. This document does not and
cannot verify it.

## Outstanding verification (legal evidence required)

1. ACE-Step: written confirmation of commercial-output terms.
2. UVR / BS-RoFormer: identify exact fork, version, and license.
3. All model checkpoints: source URL, checksum, and training-data provenance.
4. The four protected voices: signed authorization documents (stored securely
   off-repo, referenced by ID).
5. FFmpeg build: exact configuration and codec licenses.

## Reporting

To report a copyright or voice-rights issue, use the public takedown endpoint
(`POST /api/v1/copyright/takedown`) or the `/copyright` page.
