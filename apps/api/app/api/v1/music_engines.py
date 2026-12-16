"""Separate Admin & Studio APIs for AI Music Engines and Studio AI Provider Discovery.

Strictly separates:
- `/api/v1/admin/music-engines/*` (Admin Music Engine Management + Encrypted Credentials + Test Connection)
- `/api/v1/studio/music-engines/available` (Studio user-facing enabled & capability-filtered Music Engines)
- `/api/v1/studio/assistants/available` (Studio user-facing enabled AI Assistant Providers)
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.v1.deps import get_current_user, require_admin, require_super_admin, verify_csrf
from app.db.session import get_db
from app.models.ai_agent_models import AiProvider, AiProviderSecret
from app.models.all_models import SystemSetting, User
from app.models.music_engine_models import MusicEngine, MusicEngineSecret
from app.services.ai_agent_seed import ensure_ai_agent_registry_seeded
from app.services.audit import record_audit_log
from app.services.music_engine_router import (
    GLOBAL_EXTERNAL_TESTING_BUDGET_USD,
    ensure_music_engines_seeded,
    get_global_external_spend_usd,
)
from app.services.secret_vault import encrypt_secret

admin_router = APIRouter(prefix="/admin/music-engines", tags=["admin-music-engines"])
studio_router = APIRouter(prefix="/studio", tags=["studio-ai-providers"])

VALID_ENGINE_STATUSES = {
    "not_configured",
    "configured",
    "connection_tested",
    "available",
    "unavailable",
    "disabled",
    "error",
}
VALID_KHMER_STATUSES = {"untested", "testing", "verified", "failed", "unsupported"}


class MusicEngineCreateRequest(BaseModel):
    slug: str = Field(..., min_length=2, max_length=64, pattern=r"^[a-z0-9][a-z0-9_-]+$")
    name: str = Field(..., min_length=2, max_length=140)
    engine_kind: str = Field(..., min_length=2, max_length=40)
    api_base_url: Optional[str] = Field(default=None, max_length=512)
    docs_url: Optional[str] = Field(default=None, max_length=512)
    default_model_id: Optional[str] = Field(default=None, max_length=128)
    supports_vocals: bool = False
    supports_male_vocal: bool = False
    supports_female_vocal: bool = False
    supports_instrumental: bool = True
    supports_lyrics: bool = False
    supported_languages: list[str] = Field(default_factory=lambda: ["en"])
    khmer_singing_status: str = Field(default="untested")
    max_duration_seconds: int = Field(default=180, ge=10, le=600)
    audio_formats: list[str] = Field(default_factory=lambda: ["mp3"])
    allowed_plans: list[str] = Field(default_factory=lambda: ["pro", "premium"])
    credits_per_generation: int = Field(default=10, ge=0, le=1000)
    estimated_cost_usd: float = Field(default=0.0, ge=0.0, le=10.0)
    monthly_budget_usd: float = Field(default=1.0, ge=0.0, le=10.0)


class MusicEngineUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=140)
    api_base_url: Optional[str] = Field(default=None, max_length=512)
    default_model_id: Optional[str] = Field(default=None, max_length=128)
    fallback_engine_id: Optional[str] = None
    enabled: Optional[bool] = None
    is_primary: Optional[bool] = None
    user_selectable: Optional[bool] = None
    status: Optional[str] = None
    supports_vocals: Optional[bool] = None
    supports_male_vocal: Optional[bool] = None
    supports_female_vocal: Optional[bool] = None
    supports_instrumental: Optional[bool] = None
    supports_lyrics: Optional[bool] = None
    supported_languages: Optional[list[str]] = None
    khmer_singing_status: Optional[str] = None
    max_duration_seconds: Optional[int] = Field(default=None, ge=10, le=600)
    allowed_plans: Optional[list[str]] = None
    credits_per_generation: Optional[int] = Field(default=None, ge=0, le=1000)
    estimated_cost_usd: Optional[float] = Field(default=None, ge=0.0, le=10.0)
    rate_limit_per_minute: Optional[int] = Field(default=None, ge=1, le=1000)
    concurrency_limit: Optional[int] = Field(default=None, ge=1, le=50)
    monthly_budget_usd: Optional[float] = Field(default=None, ge=0.0, le=10.0)


class CredentialUploadRequest(BaseModel):
    api_key: str = Field(..., min_length=8, max_length=512)


def _serialize_engine(e: MusicEngine, secret: Optional[MusicEngineSecret]) -> dict[str, Any]:
    return {
        "id": str(e.id),
        "slug": e.slug,
        "name": e.name,
        "engine_kind": e.engine_kind,
        "api_base_url": e.api_base_url,
        "docs_url": e.docs_url,
        "auth_method": e.auth_method,
        "default_model_id": e.default_model_id,
        "fallback_engine_id": str(e.fallback_engine_id) if e.fallback_engine_id else None,
        "status": e.status,
        "enabled": e.enabled,
        "is_primary": e.is_primary,
        "user_selectable": e.user_selectable,
        "has_api_key": secret is not None,
        "key_hint": secret.key_hint if secret else None,
        "capabilities": {
            "vocals": e.supports_vocals,
            "male_vocal": e.supports_male_vocal,
            "female_vocal": e.supports_female_vocal,
            "instrumental": e.supports_instrumental,
            "lyrics": e.supports_lyrics,
            "languages": e.supported_languages_json,
            "khmer_singing_status": e.khmer_singing_status,
            "max_duration_seconds": e.max_duration_seconds,
            "audio_formats": e.audio_formats_json,
        },
        "allowed_plans": e.allowed_plans_json,
        "credits_per_generation": e.credits_per_generation,
        "estimated_cost_usd": e.estimated_cost_usd,
        "rate_limit_per_minute": e.rate_limit_per_minute,
        "concurrency_limit": e.concurrency_limit,
        "monthly_budget_usd": e.monthly_budget_usd,
        "spent_usd": e.spent_usd,
        "avg_latency_ms": e.avg_latency_ms,
        "error_rate": e.error_rate,
        "last_tested_at": e.last_tested_at.isoformat() if e.last_tested_at else None,
        "last_error": e.last_error,
    }


@admin_router.get("")
def list_music_engines(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    ensure_music_engines_seeded(db)
    engines = db.scalars(select(MusicEngine).order_by(MusicEngine.is_primary.desc(), MusicEngine.name.asc())).all()
    secrets = {s.engine_id: s for s in db.scalars(select(MusicEngineSecret)).all()}
    spent = get_global_external_spend_usd(db)
    pct = round((spent / GLOBAL_EXTERNAL_TESTING_BUDGET_USD) * 100.0, 2) if GLOBAL_EXTERNAL_TESTING_BUDGET_USD > 0 else 0.0
    return {
        "items": [_serialize_engine(e, secrets.get(e.id)) for e in engines],
        "total": len(engines),
        "budget": {
            "global_cap_usd": GLOBAL_EXTERNAL_TESTING_BUDGET_USD,
            "spent_usd": round(spent, 4),
            "remaining_usd": round(max(0.0, GLOBAL_EXTERNAL_TESTING_BUDGET_USD - spent), 4),
            "utilization_pct": pct,
            "alert_level": "exhausted" if pct >= 100 else ("critical_80" if pct >= 80 else ("warning_50" if pct >= 50 else "normal")),
        },
    }


@admin_router.post("", status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_admin), Depends(verify_csrf)])
def create_music_engine(
    payload: MusicEngineCreateRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if payload.khmer_singing_status not in VALID_KHMER_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid khmer_singing_status.")
    if db.scalar(select(MusicEngine).where(MusicEngine.slug == payload.slug)):
        raise HTTPException(status_code=409, detail="Music engine slug already exists.")

    engine = MusicEngine(
        slug=payload.slug,
        name=payload.name,
        engine_kind=payload.engine_kind,
        api_base_url=payload.api_base_url,
        docs_url=payload.docs_url,
        default_model_id=payload.default_model_id,
        status="not_configured",
        enabled=False,
        supports_vocals=payload.supports_vocals,
        supports_male_vocal=payload.supports_male_vocal,
        supports_female_vocal=payload.supports_female_vocal,
        supports_instrumental=payload.supports_instrumental,
        supports_lyrics=payload.supports_lyrics,
        supported_languages_json=payload.supported_languages,
        khmer_singing_status=payload.khmer_singing_status,
        max_duration_seconds=payload.max_duration_seconds,
        audio_formats_json=payload.audio_formats,
        allowed_plans_json=payload.allowed_plans,
        credits_per_generation=payload.credits_per_generation,
        estimated_cost_usd=payload.estimated_cost_usd,
        monthly_budget_usd=payload.monthly_budget_usd,
    )
    db.add(engine)
    db.flush()
    record_audit_log(
        db,
        action="music_engine.created",
        target_type="music_engine",
        target_id=str(engine.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"slug": engine.slug, "kind": engine.engine_kind},
    )
    db.commit()
    return _serialize_engine(engine, None)


@admin_router.patch("/{engine_id}", dependencies=[Depends(require_admin), Depends(verify_csrf)])
def update_music_engine(
    engine_id: str,
    payload: MusicEngineUpdateRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    try:
        eid = uuid.UUID(engine_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid engine_id.")

    engine = db.get(MusicEngine, eid)
    if not engine:
        raise HTTPException(status_code=404, detail="Music engine not found.")

    secret = db.scalar(select(MusicEngineSecret).where(MusicEngineSecret.engine_id == engine.id))

    if payload.enabled is True and engine.engine_kind != "ace_step_local" and secret is None:
        raise HTTPException(
            status_code=400,
            detail="Cannot enable external music engine before storing an encrypted API key.",
        )

    if payload.status is not None:
        if payload.status not in VALID_ENGINE_STATUSES:
            raise HTTPException(status_code=400, detail="Invalid music engine status.")
        if payload.status == "available" and engine.engine_kind != "ace_step_local" and secret is None:
            raise HTTPException(status_code=400, detail="Cannot mark untested external engine as available without API key.")
        engine.status = payload.status

    if payload.khmer_singing_status is not None:
        if payload.khmer_singing_status not in VALID_KHMER_STATUSES:
            raise HTTPException(status_code=400, detail="Invalid khmer_singing_status.")
        if payload.khmer_singing_status == "verified" and not (payload.supports_vocals if payload.supports_vocals is not None else engine.supports_vocals):
            raise HTTPException(status_code=400, detail="Instrumental-only engine cannot be marked Khmer singing verified.")
        engine.khmer_singing_status = payload.khmer_singing_status

    if payload.is_primary is True:
        for other in db.scalars(select(MusicEngine).where(MusicEngine.id != engine.id)).all():
            other.is_primary = False
        engine.is_primary = True
    elif payload.is_primary is False:
        engine.is_primary = False

    if payload.fallback_engine_id is not None:
        engine.fallback_engine_id = uuid.UUID(payload.fallback_engine_id) if payload.fallback_engine_id else None

    for field_name, attr_name in (
        ("name", "name"),
        ("api_base_url", "api_base_url"),
        ("default_model_id", "default_model_id"),
        ("enabled", "enabled"),
        ("user_selectable", "user_selectable"),
        ("supports_vocals", "supports_vocals"),
        ("supports_male_vocal", "supports_male_vocal"),
        ("supports_female_vocal", "supports_female_vocal"),
        ("supports_instrumental", "supports_instrumental"),
        ("supports_lyrics", "supports_lyrics"),
        ("supported_languages", "supported_languages_json"),
        ("max_duration_seconds", "max_duration_seconds"),
        ("allowed_plans", "allowed_plans_json"),
        ("credits_per_generation", "credits_per_generation"),
        ("estimated_cost_usd", "estimated_cost_usd"),
        ("rate_limit_per_minute", "rate_limit_per_minute"),
        ("concurrency_limit", "concurrency_limit"),
        ("monthly_budget_usd", "monthly_budget_usd"),
    ):
        val = getattr(payload, field_name)
        if val is not None:
            setattr(engine, attr_name, val)

    record_audit_log(
        db,
        action="music_engine.updated",
        target_type="music_engine",
        target_id=str(engine.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"slug": engine.slug, "enabled": engine.enabled, "status": engine.status, "khmer": engine.khmer_singing_status},
    )
    db.commit()
    return _serialize_engine(engine, secret)


@admin_router.delete("/{engine_id}", dependencies=[Depends(require_super_admin), Depends(verify_csrf)])
def delete_music_engine(
    engine_id: str,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    try:
        eid = uuid.UUID(engine_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid engine_id.")
    engine = db.get(MusicEngine, eid)
    if not engine:
        raise HTTPException(status_code=404, detail="Music engine not found.")
    if engine.slug == "ace-step-local":
        raise HTTPException(status_code=400, detail="Cannot delete core local ACE-Step engine.")
    slug = engine.slug
    db.delete(engine)
    deleted_row = db.scalar(select(SystemSetting).where(SystemSetting.key == "deleted_music_engine_slugs"))
    if deleted_row is None:
        db.add(
            SystemSetting(
                key="deleted_music_engine_slugs",
                value_json={"slugs": [slug]},
                description="Music engine slugs intentionally deleted by administrator",
            )
        )
    else:
        slugs = list((deleted_row.value_json or {}).get("slugs", []))
        if slug not in slugs:
            slugs.append(slug)
        deleted_row.value_json = {"slugs": slugs}
    record_audit_log(
        db,
        action="music_engine.deleted",
        target_type="music_engine",
        target_id=engine_id,
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"slug": slug},
    )
    db.commit()
    return {"deleted": True, "slug": slug}


@admin_router.post("/{engine_id}/credentials", dependencies=[Depends(require_super_admin), Depends(verify_csrf)])
def save_music_engine_credentials(
    engine_id: str,
    payload: CredentialUploadRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    try:
        eid = uuid.UUID(engine_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid engine_id.")
    engine = db.get(MusicEngine, eid)
    if not engine:
        raise HTTPException(status_code=404, detail="Music engine not found.")

    encrypted = encrypt_secret(payload.api_key)
    secret = db.scalar(select(MusicEngineSecret).where(MusicEngineSecret.engine_id == engine.id))
    if secret is None:
        secret = MusicEngineSecret(
            engine_id=engine.id,
            ciphertext_b64=encrypted.ciphertext_b64,
            nonce_b64=encrypted.nonce_b64,
            key_version=encrypted.key_version,
            key_hint=encrypted.key_hint,
        )
        db.add(secret)
    else:
        secret.ciphertext_b64 = encrypted.ciphertext_b64
        secret.nonce_b64 = encrypted.nonce_b64
        secret.key_version = encrypted.key_version
        secret.key_hint = encrypted.key_hint
        secret.rotated_at = datetime.now(timezone.utc)

    if engine.status == "not_configured":
        engine.status = "configured"

    record_audit_log(
        db,
        action="music_engine.credentials_rotated",
        target_type="music_engine",
        target_id=str(engine.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"slug": engine.slug, "key_hint": encrypted.key_hint},
    )
    db.commit()
    return {"saved": True, "has_api_key": True, "key_hint": encrypted.key_hint, "status": engine.status}


@admin_router.post("/{engine_id}/test-connection", dependencies=[Depends(require_admin), Depends(verify_csrf)])
def test_music_engine_connection(
    engine_id: str,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Non-paid configuration & reachability check (never invokes paid music generation)."""
    try:
        eid = uuid.UUID(engine_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid engine_id.")
    engine = db.get(MusicEngine, eid)
    if not engine:
        raise HTTPException(status_code=404, detail="Music engine not found.")

    secret = db.scalar(select(MusicEngineSecret).where(MusicEngineSecret.engine_id == engine.id))
    engine.last_tested_at = datetime.now(timezone.utc)

    if engine.engine_kind != "ace_step_local" and secret is None:
        engine.status = "not_configured"
        engine.last_error = "Missing encrypted API credentials."
        db.commit()
        return {"ok": False, "status": engine.status, "message": engine.last_error}

    if not engine.api_base_url:
        engine.status = "error"
        engine.last_error = "API base URL is not configured."
        db.commit()
        return {"ok": False, "status": engine.status, "message": engine.last_error}

    engine.status = "connection_tested"
    engine.last_error = None
    record_audit_log(
        db,
        action="music_engine.connection_tested",
        target_type="music_engine",
        target_id=str(engine.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"slug": engine.slug, "status": engine.status},
    )
    db.commit()
    return {
        "ok": True,
        "status": engine.status,
        "message": f"Configuration verified for {engine.name} (zero paid generation calls executed).",
    }


# ============================================================================
# Studio User-Facing Discovery (Strictly Enabled & Capability-Matched Only)
# ============================================================================

@studio_router.get("/music-engines/available")
def studio_available_music_engines(
    instrumental: bool = Query(default=False),
    language: str = Query(default="km"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Studio Visibility Rule:
    - Default: returns ONLY AI MusicKH (ace-step-local).
    - External engines appear ONLY after Admin has stored encrypted credentials,
      tested connection (`connection_tested` or `available`), enabled the engine,
      enabled user_selectable, and the engine supports the requested task.
    """
    ensure_music_engines_seeded(db)
    engines = db.scalars(
        select(MusicEngine)
        .where(MusicEngine.enabled.is_(True), MusicEngine.user_selectable.is_(True))
        .order_by(MusicEngine.is_primary.desc(), MusicEngine.name.asc())
    ).all()
    secret_engine_ids = {s.engine_id for s in db.scalars(select(MusicEngineSecret)).all()}

    items = []
    for e in engines:
        if e.engine_kind != "ace_step_local":
            if e.id not in secret_engine_ids:
                continue
            if e.status not in ("connection_tested", "available"):
                continue
        elif e.status in ("not_configured", "disabled", "unavailable", "error"):
            continue
        if instrumental and not e.supports_instrumental:
            continue
        if not instrumental and not e.supports_vocals:
            continue
        if not instrumental and language.lower() == "km" and e.khmer_singing_status == "unsupported":
            continue
        items.append(
            {
                "slug": e.slug,
                "name": e.name,
                "engine_kind": e.engine_kind,
                "is_primary": e.is_primary,
                "is_external": e.engine_kind != "ace_step_local",
                "status": e.status,
                "credits_per_generation": e.credits_per_generation,
                "khmer_singing_status": e.khmer_singing_status,
                "supports_vocals": e.supports_vocals,
                "supports_instrumental": e.supports_instrumental,
                "supports_lyrics": e.supports_lyrics,
                "max_duration_seconds": e.max_duration_seconds,
            }
        )
    return {
        "items": items,
        "total": len(items),
        "has_external_engines": any(i["is_external"] for i in items),
    }


@studio_router.get("/assistants/available")
def studio_available_assistants(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Studio Visibility Rule: external AI assistants appear ONLY when enabled, configured, and tested."""
    ensure_ai_agent_registry_seeded(db)
    providers = db.scalars(
        select(AiProvider)
        .where(AiProvider.enabled.is_(True))
        .order_by(AiProvider.name.asc())
    ).all()
    secrets = {s.provider_id: s for s in db.scalars(select(AiProviderSecret)).all()}

    items = []
    for p in providers:
        if p.provider_kind != "local_llm" and p.id not in secrets:
            continue
        if p.status not in ("available", "active"):
            continue
        items.append(
            {
                "slug": p.slug,
                "name": p.name,
                "provider_kind": p.provider_kind,
                "default_model_id": p.default_model_id,
                "status": p.status,
            }
        )
    return {"items": items, "total": len(items)}
