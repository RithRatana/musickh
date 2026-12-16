# MusicKH Music Generation Service (ACE-Step)

ACE-Step local/GPU music & vocal generation with lazy model loading, VRAM limits, and concurrency control.

## Local Run
```bash
uvicorn app.main:app --port 8101 --reload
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
