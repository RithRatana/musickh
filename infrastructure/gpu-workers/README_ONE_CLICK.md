# MusicKH AI — 1-Click GPU Worker Bootstrap

Use `bootstrap_gpu_worker.sh` to provision or safely restart a MusicKH GPU worker on **any** fresh GPU machine (Vast.ai, RunPod, Lambda, self-hosted Linux NVIDIA, Google Colab, Kaggle, or Apple Silicon macOS) in a single command.

The script is **reusable and idempotent**: re-running it pulls the latest `main`, skips already-installed dependencies and weights, cleanly restarts `uvicorn apps.workers.gpu_server:app`, restarts `cloudflared`, and prints a `/health` + `/ready` summary without ever printing secrets.

---

## 1-Line Quick Start (Vast.ai / RunPod / Lambda / Linux NVIDIA)

### Option A: Quick Tunnel (temporary `*.trycloudflare.com` URL)

```bash
curl -fsSL https://raw.githubusercontent.com/RithRatana/musickh/main/infrastructure/gpu-workers/bootstrap_gpu_worker.sh | GPU_WORKER_SHARED_SECRET="<YOUR_SHARED_SECRET>" bash
```

### Option B: Permanent Named Tunnel (`gpu-worker.musickh.com`) + R2 Voice Model Auto-Sync

```bash
curl -fsSL https://raw.githubusercontent.com/RithRatana/musickh/main/infrastructure/gpu-workers/bootstrap_gpu_worker.sh | \
  GPU_WORKER_SHARED_SECRET="<YOUR_SHARED_SECRET>" \
  CLOUDFLARE_TUNNEL_TOKEN="<YOUR_CF_TUNNEL_TOKEN>" \
  R2_ACCOUNT_ID="<YOUR_R2_ACCOUNT_ID>" \
  R2_BUCKET_NAME="<YOUR_R2_BUCKET>" \
  R2_ACCESS_KEY_ID="<YOUR_R2_ACCESS_KEY_ID>" \
  R2_SECRET_ACCESS_KEY="<YOUR_R2_SECRET_ACCESS_KEY>" \
  bash
```

> Add `INSTALL_ACE_STEP=1` before `bash` if the GPU has >= 16 GB VRAM and you want ACE-Step v1 music generation installed.

---

## Google Colab / Kaggle

Run in a GPU-enabled notebook cell:

```bash
!curl -fsSL https://raw.githubusercontent.com/RithRatana/musickh/main/infrastructure/gpu-workers/bootstrap_gpu_worker.sh | GPU_WORKER_SHARED_SECRET="<YOUR_SHARED_SECRET>" bash
```

---

## Apple Silicon MacBook (Local Dev / Testing)

```bash
curl -fsSL https://raw.githubusercontent.com/RithRatana/musickh/main/infrastructure/gpu-workers/bootstrap_gpu_worker.sh | ALLOW_CPU_MPS_FALLBACK=1 GPU_WORKER_SHARED_SECRET="<YOUR_SHARED_SECRET>" bash
```

---

## Environment Variables

| Variable | Required | Default | Description |
| :--- | :---: | :--- | :--- |
| `GPU_WORKER_SHARED_SECRET` | **Yes** | — | Shared secret matching the MusicKH API server (never logged; summary prints only `len` & `last4`). |
| `RVC_MODEL_ROOT` | No | `/opt/rvc/assets/weights` (or `$HOME/.musickh-gpu/rvc/assets/weights`) | Directory holding `.pth` and `.index` RVC voice models. |
| `CLOUDFLARE_TUNNEL_TOKEN` | No | *(empty)* | Permanent Cloudflare Named Tunnel token (`gpu-worker.musickh.com`). If omitted, starts a quick `trycloudflare.com` tunnel. |
| `R2_ACCOUNT_ID`, `R2_BUCKET_NAME`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | No | *(empty)* | Cloudflare R2 S3 credentials to auto-sync the `.pth`/`.index` models from `models/rvc/weights/`. |
| `R2_MODELS_URL` | No | *(empty)* | Alternative archive URL (`.tar.gz`, `.tar`, `.zip`) or `s3://bucket/prefix` URI for syncing RVC models. |
| `INSTALL_ACE_STEP` | No | `0` | Set to `1` to install ACE-Step v1 runtime and `ACE-Step-v1-3.5B` checkpoints. |
| `ALLOW_CPU_MPS_FALLBACK` | No | `0` | Set to `1` on Apple Silicon macOS or CPU-only hosts without `nvidia-smi`. |
| `GPU_WORKER_PORT` | No | `8100` | Local port for `uvicorn apps.workers.gpu_server:app`. |
| `MUSICKH_REPO_DIR` | No | `/opt/musickh` (or `$HOME/.musickh-gpu/musickh`) | Local git checkout path (cloned or fast-forward pulled from `main`). |

---

## Logs & Troubleshooting

- **Worker log:** `tail -f /tmp/musickh_gpu.log`
- **Tunnel log:** `tail -f /tmp/musickh_tunnel.log`
- **Health checks:**
  ```bash
  curl -fsS http://127.0.0.1:8100/health
  curl -fsS http://127.0.0.1:8100/ready
  ```
- **Safe restart:** Re-run the exact same 1-line command; it replaces only the previous `uvicorn apps.workers.gpu_server:app` and `cloudflared` PIDs without touching unrelated processes.
