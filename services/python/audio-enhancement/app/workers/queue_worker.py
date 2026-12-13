"""Concurrency-limited job worker with idempotency and cancellation support."""

from __future__ import annotations

import asyncio
from typing import Any


class ConcurrencyLimitedWorker:
    def __init__(self, max_concurrency: int = 2) -> None:
        self._semaphore = asyncio.Semaphore(max(1, max_concurrency))
        self._jobs: dict[str, dict[str, Any]] = {}
        self._idempotency: dict[str, str] = {}

    def lookup_idempotent(self, idempotency_key: str) -> dict[str, Any] | None:
        job_id = self._idempotency.get(idempotency_key)
        if not job_id:
            return None
        return self._jobs.get(job_id)

    def register_job(self, job: dict[str, Any]) -> dict[str, Any]:
        self._jobs[job["job_id"]] = job
        self._idempotency[job["idempotency_key"]] = job["job_id"]
        return job

    def update_job(self, job_id: str, **changes: Any) -> dict[str, Any] | None:
        job = self._jobs.get(job_id)
        if job is None:
            return None
        job.update(changes)
        return job

    def get_job(self, job_id: str) -> dict[str, Any] | None:
        return self._jobs.get(job_id)

    def cancel_job(self, job_id: str) -> dict[str, Any] | None:
        job = self._jobs.get(job_id)
        if not job:
            return None
        if job["status"] in ("queued", "running"):
            job["status"] = "cancelled"
            job["detail"] = "Cancelled by caller."
        return job

    def active_capacity(self) -> dict[str, int]:
        return {"tracked_jobs": len(self._jobs)}
