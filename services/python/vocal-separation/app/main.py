"""FastAPI entrypoint for MusicKH Vocal Separation Service (Demucs / UVR)."""

from __future__ import annotations

import uuid
from fastapi import FastAPI, Request

from app.api.routes import router
from app.core.config import get_settings

settings = get_settings()
app = FastAPI(title=settings.service_title, version="1.0.0")


@app.middleware("http")
async def correlation_id_middleware(request: Request, call_next):
    corr_id = request.headers.get("X-Correlation-Id") or str(uuid.uuid4())
    request.state.correlation_id = corr_id
    response = await call_next(request)
    response.headers["X-Correlation-Id"] = corr_id
    return response


app.include_router(router)
