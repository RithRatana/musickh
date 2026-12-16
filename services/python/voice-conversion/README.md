# MusicKH Voice Conversion Service (RVC v2)

Authorized RVC v2 voice conversion and an explicit Coqui XTTS-compatible cloned-voice TTS boundary with lazy loading. RVC conversion and cloned-voice TTS are separate capabilities.

## Local Run
```bash
uvicorn app.main:app --port 8103 --reload
```

## Run Tests
```bash
PYTHONPATH=. pytest tests/ -q
```

## Endpoints
- `GET /health` — Service health, lazy-loaded model state, and GPU/CPU telemetry
- `GET /ready` — Adapter readiness check (honestly reports missing binaries or weights)
- `GET /internal/v1/capabilities` — Declared capabilities and model registry
- `POST /internal/v1/jobs` — Idempotent job submission (`202 Accepted`)
- `GET /internal/v1/jobs/{job_id}` — Job status lookup
- `POST /internal/v1/jobs/{job_id}/cancel` — Job cancellation

## Model configuration

- RVC: set `RVC_MODELS_DIR` or an authenticated `GPU_WORKER_URL`; require explicit voice-owner consent.
- Cloned-voice TTS: set `TTS_MODEL_PATH`, install the approved Coqui-compatible runtime, and provide consented reference audio. Khmer support is model-dependent and is not claimed until a configured model passes a real Khmer inference test.
- No model weights are downloaded automatically.
