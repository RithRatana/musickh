"""Core orchestration & processing service for MusicKH AI Orchestrator Service."""

from __future__ import annotations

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


class ServiceProcessor:
    def __init__(self) -> None:
        settings = get_settings()
        self.service_name = settings.service_name
        self.registry = LazyModelRegistry(
            max_loaded_models=1,
            idle_unload_seconds=settings.model_idle_unload_seconds,
        )
        self.worker = ConcurrencyLimitedWorker(max_concurrency=settings.max_concurrency)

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
        return JobStatusResponse(**record)

    def get_job(self, job_id: str) -> JobStatusResponse | None:
        found = self.worker.get_job(job_id)
        return JobStatusResponse(**found) if found else None

    def cancel_job(self, job_id: str) -> JobStatusResponse | None:
        cancelled = self.worker.cancel_job(job_id)
        return JobStatusResponse(**cancelled) if cancelled else None


processor = ServiceProcessor()
