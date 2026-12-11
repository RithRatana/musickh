""""API, Database, Redis, Storage, and GPU Worker Health Monitoring."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.session import get_db
from app.services.gpu_manager import get_gpu_manager
from app.services.queue import JobQueueService

router = APIRouter(prefix="/health", tags=["Health"])


@router.get("")
def liveness():
    """Process liveness only; do not fail when downstream services are unavailable."""
    settings = get_settings()
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "environment": settings.APP_ENV,
        "mock_mode": settings.AI_MOCK_MODE,
    }


@router.get("/ready")
def readiness(db: Session = Depends(get_db)):
    """Readiness requires core API dependencies; GPU availability is informational.

    GPU workers may be scaled to zero or temporarily unavailable while durable
    jobs remain accepted by the transactional outbox. They must not remove API
    instances from service rotation.
    """
    db_ok = False
    try:
        db.execute(text("SELECT 1"))
        db_ok = True
    except Exception:
        db.rollback()

    try:
        redis_ok = bool(JobQueueService().is_healthy())
    except Exception:
        redis_ok = False

    settings = get_settings()
    gpu_status = {
        "provider": settings.GPU_PROVIDER,
        "online": False,
        "active_jobs": None,
    }
    try:
        gpu = get_gpu_manager(db=db).health_check()
        gpu_status = {
            "provider": gpu.provider,
            "online": bool(gpu.online),
            "active_jobs": gpu.active_jobs,
        }
    except Exception:
        # GPU is reported for diagnostics but is not an API readiness dependency.
        pass

    ready = db_ok and redis_ok
    payload = {
        "status": "ready" if ready else "degraded",
        "database": db_ok,
        "redis": redis_ok,
        "gpu_worker": gpu_status,
    }
    return payload if ready else JSONResponse(status_code=503, content=payload)
