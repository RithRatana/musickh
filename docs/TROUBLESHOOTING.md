# Troubleshooting Guide

1. **API returns 403 Invalid CSRF Token**: Ensure `CORS_ORIGINS` matches your exact browser origin and that you are calling `/api/v1/auth/me` or `/login` first so `csrf_token` is cached.
2. **Jobs stay `queued` in local dev**: Confirm the `worker` container is running (`docker compose logs -f worker`) and `REDIS_URL` is reachable.
3. **FFmpeg error on upload**: Verify the uploaded file is a valid WAV/MP3/FLAC/OGG/M4A under `MAX_UPLOAD_SIZE_MB` (50MB) and `MAX_AUDIO_DURATION_SECONDS` (600s).
4. **RunPod GPU Worker Timeout**: Increase `GPU_STARTUP_TIMEOUT_SECONDS` (default 180s) if cold-pulling large model weights, or pre-cache models on a RunPod network volume.
5. **Low RAM on MacBook Air M1 (8GB)**: Use Option B in `docs/LOCAL_SETUP.md` (only Postgres + Redis in Docker, native Python/Node processes).
