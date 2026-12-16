"""Runtime configuration for MusicKH Audio Processing Service (FFmpeg)."""

from __future__ import annotations

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    service_name: str
    service_title: str
    port: int
    environment: str
    max_concurrency: int
    model_idle_unload_seconds: int
    internal_api_token: str
    redis_url: str
    s3_endpoint: str
    s3_bucket: str
    job_timeout_seconds: int
    output_dir: str


def get_settings() -> Settings:
    return Settings(
        service_name="audio-processing",
        service_title="MusicKH Audio Processing Service (FFmpeg)",
        port=int(os.getenv("PORT", "8105")),
        environment=os.getenv("ENVIRONMENT", "development"),
        max_concurrency=int(os.getenv("MAX_CONCURRENCY", "2")),
        model_idle_unload_seconds=int(os.getenv("MODEL_IDLE_UNLOAD_SECONDS", "600")),
        internal_api_token=os.getenv("INTERNAL_SERVICE_TOKEN", ""),
        redis_url=os.getenv("REDIS_URL", "redis://localhost:6379/0"),
        s3_endpoint=os.getenv("R2_ENDPOINT_URL") or os.getenv("S3_ENDPOINT", ""),
        s3_bucket=os.getenv("R2_BUCKET_NAME") or os.getenv("S3_BUCKET", "musickh-media"),
        job_timeout_seconds=int(os.getenv("JOB_TIMEOUT_SECONDS", "600")),
        output_dir=os.getenv("AUDIO_OUTPUT_DIR", "./runtime/audio-processing"),
    )
