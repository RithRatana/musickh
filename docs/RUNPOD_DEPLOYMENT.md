# RunPod GPU Worker Deployment

## Why Pod-Based RunPod (Instead of Serverless)
ACE-Step, RVC (with `.pth` + `.index` voice models), and Demucs require persistent multi-GB model weights and CUDA Python environments. Standard RunPod Serverless cold-starts are too slow for multi-model audio pipelines without custom network volume baking. Therefore, `RunPodPodAdapter` (`apps/api/app/services/gpu_manager.py`) manages on-demand GPU Pods with:
- Automatic startup & `/health` polling (`GPU_STARTUP_TIMEOUT_SECONDS`)
- Daily spending cap (`GPU_DAILY_SPEND_LIMIT_USD`)
- Concurrency cap (`GPU_MAX_CONCURRENT_JOBS`)
- Idle auto-termination (`GPU_IDLE_SHUTDOWN_SECONDS`)

## Setup Steps
1. Build and push `apps/workers/Dockerfile.gpu` to Docker Hub or GHCR.
2. In RunPod Console, create a **Pod Template** pointing to your image, exposing port `8100`, with a 60GB network volume mounted at `/opt/models`.
3. Set `GPU_PROVIDER=runpod_pod`, `AI_MOCK_MODE=false`, `RUNPOD_API_KEY`, `RUNPOD_POD_TEMPLATE_ID`, and `GPU_WORKER_SHARED_SECRET` in your production `.env`.
