# MusicKH AI — Multi-Provider GPU Worker Deployment Templates

This directory provides ready-to-use deployment templates for running `apps/workers/gpu_server.py` across multiple GPU providers. Switching providers requires **zero code changes** on the API or Frontend — just update 3 lines in `.env` on your Contabo VPS and restart `api` and `worker`.

## Provider Options

| Provider | Best For | Typical Cost | GPU / VRAM | File |
| :--- | :--- | :--- | :--- | :--- |
| **Modal.com** | Serverless auto-scale, pay-per-second ($0 idle) | $30/mo free starter credits | T4 16GB / L4 24GB / A100 | `apps/workers/modal_gpu_worker.py` |
| **RunPod Pods** | Dedicated production GPU with persistent `/workspace` | ~$0.20–$0.60/hr | RTX 3090 / 4090 / L40S | `runpod/start.sh` |
| **Vast.ai** | Lowest-cost hourly dedicated GPU | ~$0.15–$0.40/hr | RTX 3090 / 4090 | `vastai/start.sh` |
| **Universal NVIDIA Docker** | Any Ubuntu/Debian GPU VPS (Lambda, Hetzner, bare-metal) | Varies by host | Any NVIDIA CUDA GPU | `docker-compose.gpu.yml` |
| **Lightning AI Studios** | Free/low-cost dev & staging with 50GB storage | Free tier (4h restarts) | T4 16GB / L4 24GB | `lightning-ai/setup.sh` |
| **Google Colab / Kaggle** | Quick free testing & demos | Free (T4 16GB) | T4 16GB | `colab-kaggle/run_worker.py` |

## Switching GPU Providers on Contabo VPS

1. Start your chosen GPU worker and copy its HTTPS URL (`GPU_WORKER_URL`) and shared secret (`GPU_WORKER_SHARED_SECRET`).
2. Verify the worker is reachable and healthy:
   ```bash
   curl -fsS https://YOUR_GPU_WORKER_URL/health
   curl -fsS https://YOUR_GPU_WORKER_URL/ready
   ```
3. On Contabo VPS (`/home/rithratana/projects/music-ai/app/.env`), update:
   ```ini
   GPU_PROVIDER=external_gpu
   GPU_WORKER_URL=https://YOUR_GPU_WORKER_URL
   GPU_WORKER_SHARED_SECRET=your_shared_secret
   ```
4. Reload the API and queue worker containers:
   ```bash
   docker compose -f infrastructure/docker-compose/docker-compose.contabo.yml up -d --force-recreate api worker
   ```

## RVC model assets and separation fallback

The Vast worker setup syncs `.pth` and `.index` files from the
`models/rvc/weights/` R2 prefix when all `R2_ACCOUNT_ID`, `R2_BUCKET_NAME`,
`R2_ACCESS_KEY_ID`, and `R2_SECRET_ACCESS_KEY` environment variables are set.
It paginates the prefix and reports synced model filenames and byte sizes
without printing credentials. Set `RVC_REQUIRED_MODEL_FILES` to a
comma-separated list of required filenames (for example `voice.pth,voice.index`)
to make startup fail if any requested file is absent from R2 or the local model
directory.

BS-RoFormer is enabled by default in the GPU worker templates, but is selected
only when its runtime and configured checkpoint pass `/ready` checks. If
readiness fails or inference is unavailable, the worker records the fallback
and retries separation with Demucs `htdemucs`. Keep the BS-RoFormer checkpoint
in the configured model directory; Demucs remains the safe fallback.
