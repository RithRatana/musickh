"""
Redis + RQ Job Queue Service with:
- Retry handling
- Job timeout
- Job cancellation
- Dead-letter / failure tracking
- Idempotency key deduplication

In-memory queueing is strictly a development/test facility. Production never
reports a job as accepted unless Redis/RQ actually accepted it.
"""

from __future__ import annotations

import json
import uuid
from typing import Any, Dict, Optional

from app.core.config import get_settings


class JobQueueService:
    def __init__(self, redis_url: Optional[str] = None) -> None:
        cfg = get_settings()
        self.redis_url = redis_url or cfg.REDIS_URL
        self.default_timeout = cfg.JOB_TIMEOUT_SECONDS
        self.max_retries = cfg.MAX_JOB_RETRIES
        self.allow_memory_fallback = bool(cfg.ALLOW_IN_MEMORY_FALLBACK and not cfg.is_production)
        self._memory_queue: list[Dict[str, Any]] = []
        self._memory_cancelled: set[str] = set()
        self._memory_dlq: list[Dict[str, Any]] = []
        self._redis = None
        self._rq_redis = None
        try:
            import redis

            self._redis = redis.Redis.from_url(self.redis_url, decode_responses=True)
            self._rq_redis = redis.Redis.from_url(self.redis_url, decode_responses=False)
            self._redis.ping()
        except Exception:
            self._redis = None
            self._rq_redis = None

    def is_healthy(self) -> bool:
        if self._redis is None:
            return False
        try:
            return bool(self._redis.ping())
        except Exception:
            return False

    def enqueue_job(
        self,
        queue_name: str,
        func_path: str,
        job_id: str,
        payload: Dict[str, Any],
        idempotency_key: str,
    ) -> Dict[str, Any]:
        if self._redis is not None and self._rq_redis is not None:
            idem_redis_key = f"khmusic:idem:{idempotency_key}"
            try:
                existing = self._redis.get(idem_redis_key)
                if existing:
                    return {"enqueued": False, "duplicate": True, "rq_job_id": existing}

                from rq import Queue, Retry

                q = Queue(name=queue_name, connection=self._rq_redis)
                rq_job = q.enqueue(
                    func_path,
                    job_id,
                    payload,
                    job_id=f"{queue_name}_{job_id}",
                    job_timeout=self.default_timeout,
                    retry=Retry(max=self.max_retries, interval=[10, 30]),
                    result_ttl=86400,
                    failure_ttl=604800,
                )
                # RQ acceptance is authoritative. A marker write failure must not
                # falsely report a failed enqueue after the worker can already run.
                try:
                    self._redis.setex(idem_redis_key, 86400, rq_job.id)
                except Exception as marker_exc:
                    return {
                        "enqueued": True,
                        "duplicate": False,
                        "rq_job_id": rq_job.id,
                        "warning": "Job accepted by RQ but idempotency marker could not be stored.",
                    }
                return {"enqueued": True, "duplicate": False, "rq_job_id": rq_job.id}
            except Exception:
                # RQ may have accepted the stable ID before the Redis marker write failed.
                try:
                    from rq.job import Job
                    existing_job = Job.fetch(f"{queue_name}_{job_id}", connection=self._rq_redis)
                    return {"enqueued": False, "duplicate": True, "rq_job_id": existing_job.id}
                except Exception:
                    return {"enqueued": False, "duplicate": False, "error": "Redis/RQ enqueue failed."}

        if not self.allow_memory_fallback:
            return {
                "enqueued": False,
                "duplicate": False,
                "error": "Redis/RQ queue is unavailable; job was not accepted.",
            }

        # In-memory fallback is intentionally limited to development and tests.
        for item in self._memory_queue:
            if item["idempotency_key"] == idempotency_key:
                return {"enqueued": False, "duplicate": True, "rq_job_id": item["rq_job_id"]}
        rq_id = f"{queue_name}_{job_id}_{uuid.uuid4().hex[:8]}"
        self._memory_queue.append(
            {
                "rq_job_id": rq_id,
                "queue_name": queue_name,
                "func_path": func_path,
                "job_id": job_id,
                "payload": payload,
                "idempotency_key": idempotency_key,
            }
        )
        return {"enqueued": True, "duplicate": False, "rq_job_id": rq_id}

    def cancel_job(self, queue_name: str, job_id: str) -> bool:
        full_id = f"{queue_name}_{job_id}"
        if self._redis is not None:
            self._redis.setex(f"khmusic:cancel:{job_id}", 3600, "1")
            try:
                from rq.job import Job

                rq_job = Job.fetch(full_id, connection=self._rq_redis or self._redis)
                rq_job.cancel()
                return True
            except Exception:
                return True
        self._memory_cancelled.add(job_id)
        return True

    def is_cancelled(self, job_id: str) -> bool:
        if self._redis is not None:
            return bool(self._redis.get(f"khmusic:cancel:{job_id}"))
        return job_id in self._memory_cancelled

    def push_dead_letter(self, job_id: str, queue_name: str, error: str, payload: Dict[str, Any]) -> None:
        entry = {"job_id": job_id, "queue_name": queue_name, "error": error, "payload": payload}
        if self._redis is not None:
            self._redis.lpush("khmusic:dlq", json.dumps(entry))
            self._redis.ltrim("khmusic:dlq", 0, 999)
        else:
            self._memory_dlq.append(entry)
