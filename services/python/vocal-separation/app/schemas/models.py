"""Pydantic v2 request/response schemas for MusicKH Vocal Separation Service (Demucs / UVR)."""

from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, Field


class JobSubmitRequest(BaseModel):
    job_id: str = Field(..., min_length=3, max_length=128)
    idempotency_key: str = Field(..., min_length=3, max_length=128)
    model_id: str | None = None
    input_uri: str | None = None
    prompt: str | None = None
    lyrics: str | None = None
    language: str = "km"
    parameters: dict[str, Any] = Field(default_factory=dict)


class JobStatusResponse(BaseModel):
    job_id: str
    service: str
    status: Literal["queued", "running", "completed", "failed", "cancelled", "model_not_configured"]
    correlation_id: str
    idempotency_key: str
    engine: str
    model_id: str | None = None
    output_uri: str | None = None
    detail: str | None = None


class CapabilityResponse(BaseModel):
    service: str
    engine: str
    capabilities: list[str]
    models: list[dict[str, Any]]
    runtime_ready: bool
    runtime_note: str
