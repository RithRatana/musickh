"""API, Database, Redis, Storage, and GPU Worker Health Monitoring."""

from __future__ import annotations

import time

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.session import get_db
from app.services.gpu_manager import get_gpu_manager
from app.services.queue import JobQueueService

router = APIRouter(prefix="/health", tags=["Health"])


@router.get("")
def liveness():
    settings = get_settings()
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "environment": settings.APP_ENV,
        "mock_mode": settings.AI_MOCK_MODE,
    }


@router.get("/ready")
def readiness(db: Session = Depends(get_db)):
    db_ok = False
    database_started = time.perf_counter()
    try:
        db.execute(text("SELECT 1"))
        db_ok = True
    except Exception:
        db_ok = False
    database_latency_ms = round((time.perf_counter() - database_started) * 1000, 2)

    redis_service = JobQueueService()
    redis_started = time.perf_counter()
    redis_ok = redis_service.is_healthy()
    redis_latency_ms = round((time.perf_counter() - redis_started) * 1000, 2)
    manager = get_gpu_manager(db=db)
    try:
        gpu = manager.health_check(lightweight=True)
    except TypeError:
        gpu = manager.health_check()
    gpu_checks = ((gpu.details or {}).get("ready") or {}).get("checks") or {}
    return {
        "status": "ready" if db_ok else "degraded",
        "database": db_ok,
        "database_latency_ms": database_latency_ms,
        "redis": redis_ok,
        "redis_latency_ms": redis_latency_ms,
        "gpu_worker": {
            "provider": gpu.provider,
            "online": gpu.online,
            "active_jobs": gpu.active_jobs,
            "gpu_name": gpu_checks.get("gpu_name"),
            "vram_total_mb": gpu_checks.get("vram_total_mb"),
            "demucs_ready": gpu_checks.get("demucs_ready"),
            "rvc_ready": gpu_checks.get("rvc_ready"),
            "ace_step_ready": gpu_checks.get("ace_step_ready"),
            "bs_roformer_ready": gpu_checks.get("bs_roformer_ready"),
        },
    }
