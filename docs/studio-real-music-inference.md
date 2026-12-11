# Studio — Real Music Inference (ACE-Step 1.5)

## Purpose

Music generation is a dedicated GPU inference service. It is separate from the existing RVC/Demucs GPU worker and from the Customer/Admin backends.

**Flow**

`Studio UI → FastAPI /jobs/music → Redis/RQ → worker_runner → ACE-Step 1.5 API → private audio storage → Song/Library → Audio Player`

The API client uses ACE-Step's documented asynchronous contract:
- `POST /release_task`
- `POST /query_result`
- `GET /v1/audio?path=...`
- `GET /health`

## Why a separate GPU service

The existing `apps/workers/gpu_server.py` is the RVC/Demucs Song Cover worker. Its legacy `/infer/music` endpoint deliberately returns HTTP 501. Do not point the ACE-Step adapter at that service.

ACE-Step 1.5 has a separate CUDA/PyTorch dependency stack. Keep it in the dedicated image `apps/workers/music/Dockerfile.ace-step`; do not merge its dependencies into `apps/workers/Dockerfile.gpu` or replace the existing RVC/SoulX/Demucs runtime.

## Build and run the dedicated service

Build on a CUDA 12.8 host:

```bash
docker build -f apps/workers/music/Dockerfile.ace-step \
  --build-arg ACE_STEP_GIT_REF=<reviewed-commit-or-release-tag> \
  -t musickh-ai/ace-step:1.5 .
```

Use a reviewed immutable Git commit or release tag for `ACE_STEP_GIT_REF`; do not deploy a floating `main` build in production.

Run with a persistent model cache volume and a strong API key stored in the deployment secret manager:

```bash
docker volume create musickh-ace-step-models

docker run -d --name musickh-ace-step \
  --gpus all \
  --restart unless-stopped \
  -p 127.0.0.1:8001:8001 \
  -v musickh-ace-step-models:/models \
  -e ACESTEP_API_KEY="$ACE_STEP_API_KEY" \
  -e ACESTEP_API_HOST=0.0.0.0 \
  -e ACESTEP_API_PORT=8001 \
  -e ACESTEP_CONFIG_PATH=acestep-v15-turbo \
  -e ACESTEP_CHECKPOINTS_DIR=/models/checkpoints \
  -e ACESTEP_INIT_LLM=auto \
  musickh-ai/ace-step:1.5
```

Bind the published port to the GPU host private interface (or an isolated overlay network), then put it behind a private HTTPS reverse proxy. Restrict inbound firewall rules to the Customer API and worker hosts. Do not expose port 8001 publicly without TLS and authentication. Keep the API key out of shell history, Git, image layers, and logs. The first request may download model assets; persist `/models` between restarts.

The upstream project documents Python 3.11–3.12, CUDA GPU support, model selection, the API server, and the async task workflow. Review the upstream install/API documentation before upgrading the pinned revision:
- https://github.com/ACE-Music/ACE-Step-1.5
- https://github.com/ACE-Music/ACE-Step-1.5/blob/main/docs/en/INSTALL.md
- https://github.com/ACE-Music/ACE-Step-1.5/blob/main/docs/en/API.md

## Customer FastAPI / RQ configuration

Add these values to the Customer API and music RQ worker environments (same private endpoint and API key):

| Variable | Production value |
|---|---|
| `ACE_STEP_API_URL` | `https://<private-ace-step-host>` |
| `ACE_STEP_API_KEY` | Strong secret, at least 24 characters |
| `ACE_STEP_MODEL_ID` | `acestep-v15-turbo` |
| `ACE_STEP_THINKING` | `true` |
| `ACE_STEP_POLL_INTERVAL_SECONDS` | `3` |
| `ACE_STEP_GENERATION_TIMEOUT_SECONDS` | `840` |
| `AI_MOCK_MODE` | `false` |

Set the same ACE-Step endpoint/key for the API and worker processes. The API rejects music generation in Production when the endpoint is missing. The worker never silently falls back to synthetic audio in Production.

The existing `GPU_PROVIDER`, `GPU_WORKER_URL`, and `GPU_WORKER_SHARED_SECRET` remain in use for RVC/Demucs. Do not replace them with the ACE-Step endpoint. Keep the existing RVC/Demucs worker deployed independently.

## Smoke tests

From the Customer API/worker network:

```bash
curl --fail --silent --show-error \
  -H "Authorization: Bearer $ACE_STEP_API_KEY" \
  "$ACE_STEP_API_URL/health"
```

Then run one controlled internal generation through Studio and verify:
1. `/jobs/music` creates a queued job and outbox event.
2. RQ worker submits one ACE-Step task and polls to success.
3. The worker downloads audio only from the configured ACE-Step origin.
4. Audio is stored under the user's private storage prefix.
5. `GeneratedFile`, `Song`, and `GenerationJob` are committed with the same output file.
6. Library returns a signed audio URL and the Studio player can play the track.
7. Failure/timeout marks the job failed and refunds credits once.
8. No synthetic/mock output is generated in Production.

## Release gates / not yet verified

- Build this dedicated image and validate CUDA/model initialization on the selected GPU.
- Confirm the selected GPU has enough VRAM and benchmark concurrency, cold start, 30/60/180/300-second generation, and queue wait.
- Confirm ACE-Step health, inference, downloaded MP3 validity, and end-to-end private storage/playback.
- Benchmark Khmer lyric quality before setting `khmer_singing_status=verified`; currently it remains unverified.
- Review licenses for the source repository, DiT checkpoint, 5Hz LM checkpoint, tokenizer/encoder and any downloaded assets. The upstream model card labels ACE-Step 1.5 MIT and states commercial use, but a community discussion has raised a request for explicit license files/clarification for model weights. Obtain written rights confirmation before relying on commercial deployment.
- Do not activate payment. This integration only uses the existing credits system.
- No Production migration, deployment, GPU provisioning, or spending has been performed by this code change.
