"""SQLAlchemy 2 ORM models for Dual AI Provider Architecture (Music Engines + Budget Ledger)."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any, Optional

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class _TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False
    )


class MusicEngine(Base, _TimestampMixin):
    __tablename__ = "music_engines"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    slug: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(140), nullable=False)
    engine_kind: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    api_base_url: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    docs_url: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    auth_method: Mapped[str] = mapped_column(String(48), default="api_key", nullable=False)
    default_model_id: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    fallback_engine_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("music_engines.id", ondelete="SET NULL"), nullable=True
    )
    status: Mapped[str] = mapped_column(String(24), default="not_configured", nullable=False, index=True)
    enabled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_primary: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    user_selectable: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    supports_vocals: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    supports_male_vocal: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    supports_female_vocal: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    supports_instrumental: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    supports_lyrics: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    supported_languages_json: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    khmer_singing_status: Mapped[str] = mapped_column(String(24), default="untested", nullable=False)
    max_duration_seconds: Mapped[int] = mapped_column(Integer, default=180, nullable=False)
    audio_formats_json: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    allowed_plans_json: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    credits_per_generation: Mapped[int] = mapped_column(Integer, default=10, nullable=False)
    estimated_cost_usd: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    rate_limit_per_minute: Mapped[int] = mapped_column(Integer, default=20, nullable=False)
    concurrency_limit: Mapped[int] = mapped_column(Integer, default=2, nullable=False)
    monthly_budget_usd: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    spent_usd: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    avg_latency_ms: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    error_rate: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    last_tested_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    last_error: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    config_json: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)


class MusicEngineSecret(Base, _TimestampMixin):
    __tablename__ = "music_engine_secrets"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    engine_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("music_engines.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    ciphertext_b64: Mapped[str] = mapped_column(Text, nullable=False)
    nonce_b64: Mapped[str] = mapped_column(String(64), nullable=False)
    key_version: Mapped[str] = mapped_column(String(32), default="hmac-ctr-v1", nullable=False)
    key_hint: Mapped[str] = mapped_column(String(32), nullable=False)
    rotated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)


class AiProviderUsageLedger(Base, _TimestampMixin):
    __tablename__ = "ai_provider_usage_ledger"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    domain: Mapped[str] = mapped_column(String(24), nullable=False, index=True)  # "assistant" | "music"
    provider_slug: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    job_id: Mapped[Optional[str]] = mapped_column(String(128), nullable=True, index=True)
    idempotency_key: Mapped[str] = mapped_column(String(160), unique=True, nullable=False)
    reserved_usd: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    actual_usd: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    credits_charged: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="reserved", nullable=False, index=True)
    latency_ms: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    error_code: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
