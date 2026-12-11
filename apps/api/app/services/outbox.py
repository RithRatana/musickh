"""Durable PostgreSQL outbox dispatcher for customer AI jobs.

Delivery is at-least-once. Stable RQ job IDs and worker-side job state checks
provide deduplication; the database outbox remains the source of truth.
"""
from __future__ import annotations

import time
import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import or_, select

from app.core.config import get_settings
from app.db.session import SessionLocal
from app.models.all_models import (
    ConversionJob, CreditTransaction, GenerationJob, OutboxEvent, SeparationJob,
)
from app.services.credits import refund_or_grant_credits
from app.services.queue import JobQueueService

MAX_ATTEMPTS = 10
LEASE_SECONDS = 120


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def dispatch_outbox_event(event_id: str) -> dict:
    """Claim one event, enqueue outside the DB transaction, then record outcome."""
    cfg = get_settings()
    if not cfg.OUTBOX_DISPATCH_ENABLED:
        return {"dispatched": False, "deferred": True, "reason": "dispatcher_disabled"}

    db = SessionLocal()
    try:
        event = db.scalar(
            select(OutboxEvent)
            .where(OutboxEvent.id == uuid.UUID(event_id))
            .with_for_update(skip_locked=True)
        )
        if event is None:
            return {"dispatched": False, "deferred": True, "reason": "not_claimed"}
        now = _utcnow()
        if event.status == "dispatched":
            return {"dispatched": True, "duplicate": True}
        if event.status == "dead_letter":
            return {"dispatched": False, "dead_letter": True}
        if event.available_at > now or (event.locked_until and event.locked_until > now):
            return {"dispatched": False, "deferred": True}

        event.status = "processing"
        event.locked_until = now + timedelta(seconds=LEASE_SECONDS)
        event.attempts += 1
        db.commit()

        queue_result = JobQueueService().enqueue_job(
            event.queue_name,
            event.func_path,
            event.job_id,
            event.payload_json,
            event.event_key,
        )

        event = db.scalar(select(OutboxEvent).where(OutboxEvent.id == uuid.UUID(event_id)).with_for_update())
        if event is None:
            return {"dispatched": False, "reason": "event_removed"}
        if queue_result.get("enqueued") or queue_result.get("duplicate"):
            event.status = "dispatched"
            event.dispatched_at = _utcnow()
            event.locked_until = None
            event.last_error = None
            db.commit()
            return {"dispatched": True, "duplicate": bool(queue_result.get("duplicate"))}

        safe_error = "Queue unavailable; dispatch will be retried."
        event.last_error = safe_error
        event.locked_until = None
        if event.attempts >= MAX_ATTEMPTS:
            event.status = "dead_letter"
            _fail_job_and_refund(db, event)
            db.commit()
            return {"dispatched": False, "dead_letter": True}
        event.status = "pending"
        delay = min(300, 2 ** min(event.attempts, 8))
        event.available_at = _utcnow() + timedelta(seconds=delay)
        db.commit()
        return {"dispatched": False, "deferred": True, "retry_in_seconds": delay}
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def _fail_job_and_refund(db, event: OutboxEvent) -> None:
    models = {"music": GenerationJob, "rvc": ConversionJob, "separation": SeparationJob}
    model = models.get(event.queue_name)
    if model is None:
        return
    job = db.scalar(select(model).where(model.id == uuid.UUID(event.job_id)).with_for_update())
    if job is None or job.status in ("completed", "failed", "cancelled"):
        return
    job.status = "failed"
    job.completed_at = _utcnow()
    job.error_message = "Job dispatch failed after repeated retries."
    refund_or_grant_credits(
        db, job.user_id, job.credits_cost, "job_refund",
        "Refund for repeated job dispatch failure", str(job.id),
    )


def reconcile_stale_processing_jobs(limit: int = 50) -> int:
    """Fail and refund jobs whose RQ worker died after claiming them.

    RQ job timeout is authoritative; the extra two-minute grace avoids racing
    the worker's normal timeout/cleanup path. Jobs are not blindly re-executed
    because external GPU/storage side effects are not exactly-once.
    """
    cfg = get_settings()
    cutoff = _utcnow() - timedelta(seconds=cfg.JOB_TIMEOUT_SECONDS + 120)
    db = SessionLocal()
    reconciled = 0
    try:
        for model in (GenerationJob, ConversionJob, SeparationJob):
            jobs = db.scalars(
                select(model)
                .where(
                    model.status == "processing",
                    model.started_at.is_not(None),
                    model.started_at < cutoff,
                )
                .order_by(model.started_at)
                .limit(limit)
                .with_for_update(skip_locked=True)
            ).all()
            for job in jobs:
                job.status = "failed"
                job.completed_at = _utcnow()
                job.error_message = "Worker stopped before completing this job; credits were refunded."
                refund_or_grant_credits(
                    db, job.user_id, job.credits_cost, "job_refund",
                    "Refund for interrupted worker job", str(job.id),
                )
                reconciled += 1
        db.commit()
        return reconciled
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def dispatch_pending_outbox(limit: int = 25) -> int:
    """Claim a bounded batch with SKIP LOCKED so multiple dispatchers can coexist."""
    db = SessionLocal()
    try:
        now = _utcnow()
        events = db.scalars(
            select(OutboxEvent)
            .where(
                OutboxEvent.status.in_(("pending", "processing")),
                OutboxEvent.available_at <= now,
                or_(OutboxEvent.locked_until.is_(None), OutboxEvent.locked_until <= now),
            )
            .order_by(OutboxEvent.created_at)
            .limit(limit)
            .with_for_update(skip_locked=True)
        ).all()
        ids = [str(event.id) for event in events]
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()

    delivered = 0
    for event_id in ids:
        try:
            if dispatch_outbox_event(event_id).get("dispatched"):
                delivered += 1
        except Exception:
            # Leave the lease to expire; the next scheduler pass will reclaim it.
            continue
    return delivered


def run_outbox_dispatcher() -> None:
    """Long-running worker-side poller; safe to run in more than one process."""
    cfg = get_settings()
    while cfg.OUTBOX_DISPATCH_ENABLED:
        try:
            reconcile_stale_processing_jobs()
            dispatch_pending_outbox()
        except Exception:
            # Keep the dispatcher alive; application monitoring should surface DB errors.
            pass
        time.sleep(max(1, cfg.OUTBOX_POLL_INTERVAL_SECONDS))
