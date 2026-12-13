"""FastAPI routes for health, capabilities, and internal AI job lifecycle."""

from __future__ import annotations

import hmac
from fastapi import APIRouter, Depends, Header, HTTPException, Request

from app.core.config import get_settings
from app.core.gpu_monitor import get_hardware_status
from app.schemas.models import CapabilityResponse, JobStatusResponse, JobSubmitRequest
from app.services.processor import processor

router = APIRouter()


def verify_internal_token(x_internal_token: str | None = Header(default=None)) -> None:
    """Fail-closed internal service authentication (SEC-01).

    Rejects requests whenever INTERNAL_SERVICE_TOKEN is unset/empty (503)
    or when X-Internal-Token is missing/invalid (401), using constant-time comparison.
    Never logs or returns the expected token value.
    """
    expected = get_settings().internal_api_token.strip()
    if not expected:
        raise HTTPException(status_code=503, detail="Internal authentication is not configured.")
    if not x_internal_token or not hmac.compare_digest(x_internal_token, expected):
        raise HTTPException(status_code=401, detail="Invalid or missing internal service token.")


@router.get("/health")
def health():
    caps = processor.capabilities()
    return {
        "status": "ok",
        "service": processor.service_name,
        "runtime_ready": caps.runtime_ready,
        "runtime_note": caps.runtime_note,
        "loaded_models": processor.registry.loaded_models(),
        "hardware": get_hardware_status(),
    }


@router.get("/ready")
def ready():
    caps = processor.capabilities()
    return {
        "service": processor.service_name,
        "ready": caps.runtime_ready,
        "note": caps.runtime_note,
    }


@router.get("/internal/v1/capabilities", response_model=CapabilityResponse, dependencies=[Depends(verify_internal_token)])
def get_capabilities():
    return processor.capabilities()


@router.post("/internal/v1/jobs", response_model=JobStatusResponse, status_code=202, dependencies=[Depends(verify_internal_token)])
def submit_job(payload: JobSubmitRequest, request: Request):
    corr_id = getattr(request.state, "correlation_id", "local")
    return processor.submit_job(payload, correlation_id=corr_id)


@router.get("/internal/v1/jobs/{job_id}", response_model=JobStatusResponse, dependencies=[Depends(verify_internal_token)])
def get_job(job_id: str):
    job = processor.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job


@router.post("/internal/v1/jobs/{job_id}/cancel", response_model=JobStatusResponse, dependencies=[Depends(verify_internal_token)])
def cancel_job(job_id: str):
    job = processor.cancel_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job
