"""Core orchestration & processing service for MusicKH Audio Enhancement Service."""

from __future__ import annotations

import asyncio
from pathlib import Path

from app.adapters.engine_adapter import (
    CAPABILITIES,
    ENGINE_NAME,
    MODELS,
    check_runtime_readiness,
    load_engine_handle,
)
from app.core.config import get_settings
from app.core.lazy_loader import LazyModelRegistry
from app.schemas.models import CapabilityResponse, JobStatusResponse, JobSubmitRequest
from app.workers.queue_worker import ConcurrencyLimitedWorker
from app.adapters.rabbitmq_transport import create_job_transport
from app.adapters.ffmpeg import resolve_input, run_ffmpeg


class ServiceProcessor:
    def __init__(self) -> None:
        settings = get_settings()
        self.service_name = settings.service_name
        self.registry = LazyModelRegistry(
            max_loaded_models=1,
            idle_unload_seconds=settings.model_idle_unload_seconds,
        )
        self.worker = ConcurrencyLimitedWorker(max_concurrency=settings.max_concurrency)
        self.transport = create_job_transport(self.service_name, settings.redis_url)
        self.settings = settings

    def capabilities(self) -> CapabilityResponse:
        ready, note = check_runtime_readiness()
        return CapabilityResponse(
            service=self.service_name,
            engine=ENGINE_NAME,
            capabilities=CAPABILITIES,
            models=MODELS,
            runtime_ready=ready,
            runtime_note=note,
        )

    def submit_job(self, req: JobSubmitRequest, correlation_id: str) -> JobStatusResponse:
        existing = self.worker.lookup_idempotent(req.idempotency_key)
        if existing:
            return JobStatusResponse(**existing)

        target_model = req.model_id or (MODELS[0]["id"] if MODELS else ENGINE_NAME)
        handle = self.registry.get_or_load(target_model, lambda: load_engine_handle(target_model))
        status = "queued" if handle["ready"] else "model_not_configured"
        record = {
            "job_id": req.job_id,
            "service": self.service_name,
            "status": status,
            "correlation_id": correlation_id,
            "idempotency_key": req.idempotency_key,
            "engine": ENGINE_NAME,
            "model_id": target_model,
            "output_uri": None,
            "detail": handle["note"],
        }
        self.worker.register_job(record)
        self.transport.put_job(record)
        self.transport.enqueue(record, "audio.enhancement.requested.v1")
        if status == "queued" and req.input_uri:
            try: asyncio.get_running_loop().create_task(self._execute(record, req))
            except RuntimeError: pass
        return JobStatusResponse(**record)

    async def _execute(self, record: dict, req: JobSubmitRequest) -> None:
        self.worker.update_job(record["job_id"], status="running", detail="FFmpeg enhancement started.")
        try:
            source = resolve_input(req.input_uri or "")
            output_dir = Path(self.settings.output_dir).expanduser(); output_dir.mkdir(parents=True, exist_ok=True)
            output = output_dir / f"{record['job_id']}.mp3"
            p = req.parameters
            filters = []
            if p.get("vocal_cleaning", True): filters += ["highpass=f=80", "equalizer=f=2800:t=q:w=1.2:g=1.8", "equalizer=f=6500:t=q:w=1.8:g=-1.5"]
            if p.get("noise_reduction", True):
                strength = max(0.0, min(1.0, float(p.get("denoise_strength", 0.5))))
                filters.append(f"afftdn=nf={int(-20 - strength * 30)}")
            if p.get("normalize", True): filters += ["loudnorm=I=-14:TP=-1.0:LRA=11", "alimiter=limit=0.891:attack=2:release=50:level=disabled"]
            command = ["ffmpeg", "-y", "-i", str(source), "-vn", "-af", ",".join(filters or ["anull"]), "-acodec", "libmp3lame", "-b:a", "192k", str(output)]
            await run_ffmpeg(command, self.worker._semaphore, self.settings.job_timeout_seconds)
            updated = self.worker.update_job(record["job_id"], status="completed", output_uri=f"file://{output}", detail="FFmpeg enhancement completed.")
            if updated: self.transport.put_job(updated)
        except asyncio.CancelledError: raise
        except Exception as exc:
            updated = self.worker.update_job(record["job_id"], status="failed", detail=str(exc))
            if updated: self.transport.put_job(updated)

    def get_job(self, job_id: str) -> JobStatusResponse | None:
        found = self.worker.get_job(job_id) or self.transport.get_job(job_id)
        return JobStatusResponse(**found) if found else None

    def cancel_job(self, job_id: str) -> JobStatusResponse | None:
        cancelled = self.worker.cancel_job(job_id) or self.transport.cancel(job_id)
        if cancelled: self.transport.put_job(cancelled)
        return JobStatusResponse(**cancelled) if cancelled else None


processor = ServiceProcessor()
