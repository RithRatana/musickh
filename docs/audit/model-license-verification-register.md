# Model & Engine License Verification Register — MusicKH AI

> **Honesty rule:** This register records only what is verifiable from the
> repository or authentic upstream references already documented in the repo.
> Official URLs, versions, licenses, commercial-use permissions, redistribution
> restrictions, dataset provenance, and checkpoint SHA-256 checksums that are
> **not** verified in the repository are explicitly marked `UNKNOWN` or
> `BLOCKED`. Nothing here is legal advice or commercial clearance.
>
> Last updated: 2026-12-11

## Status legend
- **VERIFIED** — license/pin confirmed from an authentic repository artifact or pinned dependency.
- **PARTIAL** — some runtime/pin facts are verified in the repo, while commercial terms, weights license, or checksums remain outstanding.
- **UNKNOWN** — not verified in the repository; external evidence required.
- **BLOCKED** — known incompatible or unapproved for commercial production.

---

## 1. Per-Engine & Dependency Verification (All 8 Required Fields)

### 1. ACE-Step (Music Generation)
| Field | Value | Status |
|---|---|---|
| Official source URL | `https://github.com/ACE-Music/ACE-Step-1.5` (code) · `https://huggingface.co/ACE-Music/Ace-Step1.5` (model listing) | VERIFIED (repo ref) |
| Exact version | Model ID `acestep-v15-turbo`; code commit `dce621408bee8c31b4fcf4811682eb9359e1bc94`; model rev `19671f406d603126926c1b7e2adc169acbcade22` (`services/python/music-generation/app/adapters/engine_adapter.py:10-12`) | VERIFIED |
| License name & source | MIT (declared in upstream repository `ACE-Music/ACE-Step-1.5`) | PARTIAL |
| Commercial-use permission | **PENDING REVIEW / UNKNOWN** — official commercial-output clarification discussion (`ACE-Music/ACE-Step-1.5/discussions/1256`) remains unanswered; do **not** claim copyright-free output or Content ID immunity | UNKNOWN |
| Redistribution restrictions | MIT requires copyright & permission notice for code; weights/output commercial redistribution terms `UNKNOWN` | PARTIAL |
| Dataset provenance | `UNKNOWN` | UNKNOWN |
| Checkpoint source & SHA-256 | Staged externally at `ACESTEP_MODEL_PATH` (`Ace-Step1.5` rev `19671f406d603126926c1b7e2adc169acbcade22`); file SHA-256 `UNKNOWN` | UNKNOWN |
| Verification status | **PARTIAL** (code/model rev pinned; commercial output terms, SHA-256 & dataset provenance `UNKNOWN`) | PARTIAL |

### 2. UVR (Standalone Engine Label)
| Field | Value | Status |
|---|---|---|
| Official source URL | `UNKNOWN` — referenced only as label `uvr` in `apps/api/app/api/v1/admin_enterprise.py` and `apps/api/app/schemas/common.py` | UNKNOWN |
| Exact version | `UNKNOWN` (no package or fork pinned in repo) | UNKNOWN |
| License name & source | `UNKNOWN` (varies by UVR fork; multiple UVR builds/weights carry non-commercial terms) | UNKNOWN |
| Commercial-use permission | **BLOCKED** until exact fork, version, and license are identified and verified | BLOCKED |
| Redistribution restrictions | `UNKNOWN` | UNKNOWN |
| Dataset provenance | `UNKNOWN` | UNKNOWN |
| Checkpoint source & SHA-256 | `UNKNOWN` | UNKNOWN |
| Verification status | **BLOCKED** for commercial vocal-separation claims | BLOCKED |

### 3. BS-RoFormer (Vocal Separation via `audio-separator`)
| Field | Value | Status |
|---|---|---|
| Official source URL | Wrapper: PyPI `audio-separator` (`nomadkaraoke/python-audio-separator`, installed in `apps/workers/Dockerfile.gpu:45`); checkpoint source URL `UNKNOWN` | PARTIAL |
| Exact version | Wrapper `audio-separator==0.49.1` (`apps/workers/Dockerfile.gpu:13,45`); checkpoint file `model_bs_roformer_ep_317_sdr_12.9755.ckpt` (`Dockerfile.gpu:75`) | PARTIAL |
| License name & source | Wrapper: MIT (declared upstream; verify wheel metadata at build). Checkpoint weights license: `UNKNOWN` | UNKNOWN |
| Commercial-use permission | **UNKNOWN** — community RoFormer/UVR checkpoints may carry non-commercial terms | UNKNOWN |
| Redistribution restrictions | `UNKNOWN` (weights not committed to repo; staged externally at `/opt/roformer-models`) | UNKNOWN |
| Dataset provenance | `UNKNOWN` | UNKNOWN |
| Checkpoint source & SHA-256 | Path `/opt/roformer-models/model_bs_roformer_ep_317_sdr_12.9755.ckpt`; source URL & SHA-256 `UNKNOWN` | UNKNOWN |
| Verification status | **UNKNOWN** (wrapper pinned; checkpoint license, source URL, provenance & SHA-256 `UNKNOWN`) | UNKNOWN |

### 4. FFmpeg (Audio Processing, Probing, Mixing & Encoding)
| Field | Value | Status |
|---|---|---|
| Official source URL | `https://ffmpeg.org/` (installed via OS `apt` repositories in Dockerfiles) | VERIFIED |
| Exact version | `apps/api/Dockerfile` & `apps/workers/Dockerfile`: Debian 12 (Bookworm) `ffmpeg 5.x` / `ffprobe 5.x` (verified by regex check). `apps/workers/Dockerfile.gpu`: Ubuntu 24.04 `apt` `ffmpeg` (exact version `UNKNOWN`). `apps/workers/{music,rvc,separation}/Dockerfile`: `apt` `ffmpeg` (exact version `UNKNOWN`) | PARTIAL |
| License name & source | LGPL-2.1+ or GPL-2.0+/GPL-3.0+ depending on build flags (`--enable-gpl`, `--enable-nonfree`). Standard Debian/Ubuntu `ffmpeg` builds enable GPL codecs (`libx264`/`libx265`), but exact `ffmpeg -buildconf` output is not captured in repo | UNKNOWN |
| Commercial-use permission | Allowed under LGPL/GPL when compliance obligations are satisfied (no `--enable-nonfree` redistribution); exact obligations `UNKNOWN` until `-buildconf` is recorded | UNKNOWN |
| Redistribution restrictions | If container images containing GPL-linked FFmpeg are distributed, GPL source-offer / notice obligations apply; SaaS-only execution has narrower triggers, **unverified by legal counsel** | UNKNOWN |
| Dataset provenance | N/A (DSP/codec binary, not an AI model) | VERIFIED (N/A) |
| Checkpoint source & SHA-256 | N/A (binary package; container image digests & `ffmpeg -buildconf` output `UNKNOWN`) | UNKNOWN |
| Verification status | **UNKNOWN** — run `ffmpeg -version && ffmpeg -buildconf` inside each built container image and commit the output | UNKNOWN |

### 5. Matchering (Reference Mastering)
| Field | Value | Status |
|---|---|---|
| Official source URL | `https://github.com/sergree/matchering` (installed from PyPI via `apps/workers/requirements.txt:10`) | VERIFIED |
| Exact version | `matchering==2.0.6` (`apps/workers/requirements.txt:10`) | VERIFIED |
| License name & source | GPL-3.0 (`ARCHITECTURE.md:125`, upstream repo) | VERIFIED (declared) |
| Commercial-use permission | Permitted under GPL-3.0 subject to copyleft compliance | PARTIAL |
| Redistribution restrictions | **GPL-3.0 copyleft applies to worker-image distribution** — must ship GPL-3.0 license text, notices, and corresponding source offer if worker images are distributed (`ARCHITECTURE.md:125`) | PARTIAL |
| Dataset provenance | N/A (DSP mastering library) | VERIFIED (N/A) |
| Checkpoint source & SHA-256 | N/A (Python wheel; wheel SHA-256 lockfile not pinned -> `UNKNOWN`) | PARTIAL |
| Verification status | **PARTIAL** (version & GPL-3.0 verified; release compliance package/source-offer process required before image distribution) | PARTIAL |

### 6. Demucs (`htdemucs`, Vocal Separation)
| Field | Value | Status |
|---|---|---|
| Official source URL | `https://github.com/facebookresearch/demucs` (PyPI `demucs`) | VERIFIED |
| Exact version | `demucs==4.0.1` (`apps/workers/Dockerfile.gpu:12,43`) | VERIFIED |
| License name & source | MIT (project code, `docs/zero-shot-engine-evaluation.md`) | VERIFIED (code) |
| Commercial-use permission | Code permitted under MIT; model weights commercial/dataset terms `UNKNOWN` | PARTIAL |
| Redistribution restrictions | MIT notice required for code; weights redistribution terms `UNKNOWN` | PARTIAL |
| Dataset provenance | `UNKNOWN` (not verified in repo) | UNKNOWN |
| Checkpoint source & SHA-256 | `/opt/demucs-models/955717e8-8726e21a.th` (`Dockerfile.gpu:77-78`); full SHA-256 `UNKNOWN` (`955717e8` is only the Torch Hub filename prefix) | UNKNOWN |
| Verification status | **PARTIAL** (code & version verified; weights provenance & full SHA-256 `UNKNOWN`) | PARTIAL |

### 7. SoulX-Singer-SVC (Singing Voice Conversion)
| Field | Value | Status |
|---|---|---|
| Official source URL | `https://github.com/Soul-AILab/SoulX-Singer.git` (`apps/workers/Dockerfile.gpu:28`) | VERIFIED |
| Exact version | Commit `81aeb3ae772c70093c3de74dc23c92d983801ae4` (`apps/workers/Dockerfile.gpu:15,29`) | VERIFIED |
| License name & source | Apache-2.0 (publisher declaration for code + weights, `docs/soulx-singer-svc-integration.md:18`) | PARTIAL |
| Commercial-use permission | Declared Apache-2.0, but **disabled by default (`SOULX_ENABLED=false`)** pending transitive dependency & checkpoint review | PARTIAL |
| Redistribution restrictions | Apache-2.0 requires NOTICE/license retention; transitive dependency licenses in `/opt/soulx-singer/requirements.txt` are `UNKNOWN` | UNKNOWN |
| Dataset provenance | `UNKNOWN` | UNKNOWN |
| Checkpoint source & SHA-256 | `/opt/soulx-singer/pretrained_models/model-svc.pt` & `rmvpe/rmvpe.pt` (intentionally excluded from image); SHA-256 `UNKNOWN` | UNKNOWN |
| Verification status | **PARTIAL** (commit pinned, disabled by default; SHA-256, dataset provenance & transitive deps `UNKNOWN`) | PARTIAL |

### 8. Additional Runtime & Supporting Models (`RVC WebUI`, `pyloudnorm`, `Seed-VC`)
| Engine | Official Source URL | Exact Version | License | Commercial Permission | Redistribution Restrictions | Dataset Provenance | Checkpoint & SHA-256 | Status |
|---|---|---|---|---|---|---|---|---|
| **RVC WebUI** | `https://github.com/RVC-Project/Retrieval-based-Voice-Conversion-WebUI.git` | Commit `81eed5e8f68b6bed1789f682fe78cdd324495afc` (`Dockerfile.gpu:14,21-22`) | MIT (code) | Code MIT; per-voice weights & `hubert_base`/`rmvpe.pt` `UNKNOWN` | MIT notice for code; weights `UNKNOWN` | `UNKNOWN` | `hubert_base`, `rmvpe.pt`, and 4 protected voice `.pth`/`.index` — all SHA-256 `UNKNOWN` | PARTIAL |
| **pyloudnorm** | `https://github.com/csteinmetz1/pyloudnorm` | `0.1.1` (`apps/workers/requirements.txt:8`) | MIT | Permitted (MIT) | MIT notice | N/A | N/A | VERIFIED |
| **Seed-VC** | `docs/seed-vc-license-and-integration.md` (upstream archived) | `seed-uvit-whisper-base` (unpinned) | GPL-3.0 | **BLOCKED** pending legal review | GPL-3.0 copyleft | `UNKNOWN` | SHA-256 `UNKNOWN` | BLOCKED |

---

## 2. Consolidated Deployed AI Checkpoint & Provenance Registry

| Checkpoint | Source URL | Version / Pin | Path | Dataset Provenance | SHA-256 Checksum | Status |
|---|---|---|---|---|---|---|
| ACE-Step 1.5 (`acestep-v15-turbo`) | `https://huggingface.co/ACE-Music/Ace-Step1.5` | code `dce621408bee8c31b4fcf4811682eb9359e1bc94` / model `19671f406d603126926c1b7e2adc169acbcade22` | `ACESTEP_MODEL_PATH` | `UNKNOWN` | `UNKNOWN` | PARTIAL |
| BS-RoFormer | `UNKNOWN` | `audio-separator==0.49.1` | `/opt/roformer-models/model_bs_roformer_ep_317_sdr_12.9755.ckpt` | `UNKNOWN` | `UNKNOWN` | UNKNOWN |
| UVR (standalone label) | `UNKNOWN` | `UNKNOWN` | `UNKNOWN` | `UNKNOWN` | `UNKNOWN` | BLOCKED |
| Demucs `htdemucs` | `UNKNOWN` (Torch Hub) | `demucs==4.0.1` | `/opt/demucs-models/955717e8-8726e21a.th` | `UNKNOWN` | `UNKNOWN` | PARTIAL |
| RVC `hubert_base` | `UNKNOWN` | RVC `81eed5e8f68b6bed1789f682fe78cdd324495afc` | `/opt/rvc/assets/hubert_base` | `UNKNOWN` | `UNKNOWN` | UNKNOWN |
| RVC `rmvpe.pt` | `UNKNOWN` | RVC `81eed5e8f68b6bed1789f682fe78cdd324495afc` | `/opt/rvc/assets/rmvpe/rmvpe.pt` | `UNKNOWN` | `UNKNOWN` | UNKNOWN |
| Protected Voice: Keo Sarath (`keo-sarath.pth`) | `UNKNOWN` (GPU worker) | `rvc_v2` | `models/rvc/keo-sarath.pth` (+ `.index`) | `UNKNOWN` | `UNKNOWN` | UNKNOWN (immutable) |
| Protected Voice: Pen Ran (`pen-ran.pth`) | `UNKNOWN` (GPU worker) | `rvc_v2` | `models/rvc/pen-ran.pth` (+ `.index`) | `UNKNOWN` | `UNKNOWN` | UNKNOWN (immutable) |
| Protected Voice: Sinn Sisamouth (`sinn-sisamouth.pth`) | `UNKNOWN` (GPU worker) | `rvc_v2` | `models/rvc/sinn-sisamouth.pth` (+ `.index`) | `UNKNOWN` | `UNKNOWN` | UNKNOWN (immutable) |
| Protected Voice: In Yeng (`in-yeng.pth`) | `UNKNOWN` (GPU worker) | `rvc_v2` | `models/rvc/in-yeng.pth` (+ `.index`) | `UNKNOWN` | `UNKNOWN` | UNKNOWN (immutable) |
| SoulX-Singer-SVC (`model-svc.pt`, `rmvpe.pt`) | `https://github.com/Soul-AILab/SoulX-Singer.git` | `81aeb3ae772c70093c3de74dc23c92d983801ae4` | `/opt/soulx-singer/pretrained_models/{model-svc.pt,rmvpe/rmvpe.pt}` | `UNKNOWN` | `UNKNOWN` | UNKNOWN |
| Seed-VC (`seed-uvit-whisper-base`) | `UNKNOWN` (archived) | `UNKNOWN` | `UNKNOWN` | `UNKNOWN` | `UNKNOWN` | BLOCKED |
