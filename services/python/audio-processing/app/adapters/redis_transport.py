"""Redis Streams transport used by CPU/GPU services.

Redis is optional at import time so unit tests and a fresh checkout remain
usable. When configured and reachable, job records and queue messages survive
process restarts; otherwise the caller receives an explicit local fallback.
"""
from __future__ import annotations

import json
import os
import time
from typing import Any


class RedisJobTransport:
    def __init__(self, service: str, redis_url: str | None = None) -> None:
        self.service = service
        self.redis_url = redis_url or os.getenv("REDIS_URL", "redis://localhost:6379/0")
        self.allow_fallback = os.getenv("ALLOW_IN_MEMORY_FALLBACK", "true").strip().lower() in {"1", "true", "yes"}
        self.available = False
        self._client: Any = None
        self._local: dict[str, dict[str, Any]] = {}
        try:
            import redis  # type: ignore
            self._client = redis.Redis.from_url(self.redis_url, decode_responses=True, socket_connect_timeout=0.2)
            self._client.ping()
            self.available = True
        except Exception as exc:
            self._client = None
            if not self.allow_fallback:
                raise RuntimeError(f"Redis is required for {service}; in-memory fallback is disabled.") from exc

    @property
    def backend(self) -> str:
        return "redis-streams" if self.available else "in-memory-fallback"

    def put_job(self, job: dict[str, Any]) -> None:
        self._local[job["job_id"]] = dict(job)
        if self.available:
            self._client.hset(f"musickh:{self.service}:jobs:state", job["job_id"], json.dumps(job))
            self._client.set(f"musickh:{self.service}:idempotency:{job['idempotency_key']}", job["job_id"], nx=True)

    def get_job(self, job_id: str) -> dict[str, Any] | None:
        if self.available:
            raw = self._client.hget(f"musickh:{self.service}:jobs:state", job_id)
            if raw:
                return json.loads(raw)
        return self._local.get(job_id)

    def enqueue(self, job: dict[str, Any], event_type: str) -> str:
        message = {"job": json.dumps(job), "eventType": event_type, "enqueuedAt": str(time.time())}
        if self.available:
            key = f"musickh:{self.service}:idempotency:{job['idempotency_key']}"
            existing = self._client.get(key)
            if existing and existing != job["job_id"]:
                return "duplicate"
            self._client.set(key, job["job_id"], nx=True)
            return str(self._client.xadd(f"musickh:{self.service}:jobs", message, maxlen=10000, approximate=True))
        return job["job_id"]

    def cancel(self, job_id: str) -> dict[str, Any] | None:
        job = self.get_job(job_id)
        if job and job.get("status") in {"queued", "running"}:
            job["status"] = "cancelled"
            job["detail"] = "Cancelled by caller."
            self.put_job(job)
        return job
