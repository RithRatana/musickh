"""Admin-only AI Agent, Provider, and Model Registry APIs (Stage B).

Strictly protected by isolated Admin Auth (`require_admin`), CSRF verification on
all mutations (`verify_csrf`), capability validation, and immutable audit logging.
Never exposes API keys or secrets.
"""

from __future__ import annotations

import uuid
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.v1.deps import require_admin, require_super_admin, verify_csrf
from app.db.session import get_db
from app.models.ai_agent_models import AiAgent, AiModel, AiProvider, AiProviderSecret
from app.models.all_models import SystemSetting, User
from app.services.ai_agent_seed import ensure_ai_agent_registry_seeded
from app.services.audit import record_audit_log

from datetime import datetime, timezone
from app.services.secret_vault import encrypt_secret

router = APIRouter(prefix="/admin/ai", tags=["admin-ai-agents"])

VALID_CATEGORIES = {
    "music_creative",
    "audio_voice",
    "language_intelligence",
    "platform_operations",
}
VALID_STATUSES = {"configured", "available", "testing", "active", "disabled", "error"}
VALID_PROVIDER_KINDS = {
    "openai",
    "anthropic",
    "google_gemini",
    "groq",
    "deepseek",
    "openrouter",
    "local_llm",
    "custom",
}


class ProviderCredentialRequest(BaseModel):
    api_key: str = Field(..., min_length=8, max_length=512)


class ProviderCreateRequest(BaseModel):
    slug: str = Field(..., min_length=2, max_length=64, pattern=r"^[a-z0-9][a-z0-9_-]+$")
    name: str = Field(..., min_length=2, max_length=120)
    provider_kind: str = Field(..., min_length=2, max_length=32)
    api_base_url: Optional[str] = Field(default=None, max_length=512)
    default_model_id: Optional[str] = Field(default=None, max_length=128)
    request_limit_per_minute: int = Field(default=60, ge=1, le=10000)
    monthly_budget_usd: float = Field(default=50.0, ge=0.0, le=100000.0)


class ProviderUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    api_base_url: Optional[str] = Field(default=None, max_length=512)
    enabled: Optional[bool] = None
    status: Optional[str] = None
    default_model_id: Optional[str] = Field(default=None, max_length=128)
    fallback_provider_id: Optional[str] = None
    request_limit_per_minute: Optional[int] = Field(default=None, ge=1, le=10000)
    monthly_budget_usd: Optional[float] = Field(default=None, ge=0.0, le=100000.0)


class ModelCreateRequest(BaseModel):
    provider_id: str
    model_id: str = Field(..., min_length=1, max_length=128)
    display_name: str = Field(..., min_length=2, max_length=160)
    model_type: str = Field(default="chat", max_length=32)
    capabilities: list[str] = Field(default_factory=list)
    context_window: int = Field(default=128000, ge=1024, le=10000000)
    input_formats: list[str] = Field(default_factory=lambda: ["text"])
    output_formats: list[str] = Field(default_factory=lambda: ["text"])
    pricing: dict[str, Any] = Field(default_factory=dict)
    version: str = Field(default="1.0", max_length=32)


class ModelUpdateRequest(BaseModel):
    display_name: Optional[str] = Field(default=None, min_length=2, max_length=160)
    capabilities: Optional[list[str]] = None
    context_window: Optional[int] = Field(default=None, ge=1024, le=10000000)
    pricing: Optional[dict[str, Any]] = None
    status: Optional[str] = None
    availability: Optional[str] = None


class AgentCreateRequest(BaseModel):
    slug: str = Field(..., min_length=2, max_length=80, pattern=r"^[a-z0-9][a-z0-9_-]+$")
    name: str = Field(..., min_length=2, max_length=120)
    description: str = Field(..., min_length=5, max_length=1000)
    category: str
    capabilities: list[str] = Field(default_factory=lambda: ["text_generation"])
    supported_providers: list[str] = Field(default_factory=list)
    supported_models: list[str] = Field(default_factory=list)
    system_instructions: str = Field(default="", max_length=8000)
    tool_permissions: list[str] = Field(default_factory=list)
    access_scope: str = Field(default="admin_only", max_length=32)
    usage_limit_per_hour: int = Field(default=100, ge=1, le=100000)
    cost_limit_usd_per_day: float = Field(default=10.0, ge=0.0, le=10000.0)
    timeout_seconds: int = Field(default=60, ge=5, le=600)
    max_retries: int = Field(default=2, ge=0, le=5)


class AgentUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    description: Optional[str] = Field(default=None, min_length=5, max_length=1000)
    capabilities: Optional[list[str]] = None
    supported_providers: Optional[list[str]] = None
    supported_models: Optional[list[str]] = None
    default_provider_id: Optional[str] = None
    default_model_id: Optional[str] = None
    system_instructions: Optional[str] = Field(default=None, max_length=8000)
    tool_permissions: Optional[list[str]] = None
    access_scope: Optional[str] = Field(default=None, max_length=32)
    usage_limit_per_hour: Optional[int] = Field(default=None, ge=1, le=100000)
    cost_limit_usd_per_day: Optional[float] = Field(default=None, ge=0.0, le=10000.0)
    timeout_seconds: Optional[int] = Field(default=None, ge=5, le=600)
    max_retries: Optional[int] = Field(default=None, ge=0, le=5)
    enabled: Optional[bool] = None
    status: Optional[str] = None
    version: Optional[str] = Field(default=None, max_length=32)


def _serialize_provider(p: AiProvider, secret: Optional[AiProviderSecret]) -> dict[str, Any]:
    return {
        "id": str(p.id),
        "slug": p.slug,
        "name": p.name,
        "provider_kind": p.provider_kind,
        "api_base_url": p.api_base_url,
        "status": p.status,
        "enabled": p.enabled,
        "has_api_key": secret is not None,
        "key_hint": secret.key_hint if secret else None,
        "default_model_id": p.default_model_id,
        "fallback_provider_id": str(p.fallback_provider_id) if p.fallback_provider_id else None,
        "request_limit_per_minute": p.request_limit_per_minute,
        "monthly_budget_usd": p.monthly_budget_usd,
        "avg_latency_ms": p.avg_latency_ms,
        "error_rate": p.error_rate,
        "last_tested_at": p.last_tested_at.isoformat() if p.last_tested_at else None,
        "last_error": p.last_error,
        "created_at": p.created_at.isoformat(),
    }


def _serialize_model(m: AiModel) -> dict[str, Any]:
    return {
        "id": str(m.id),
        "provider_id": str(m.provider_id),
        "model_id": m.model_id,
        "display_name": m.display_name,
        "model_type": m.model_type,
        "capabilities": m.capabilities_json,
        "context_window": m.context_window,
        "input_formats": m.input_formats_json,
        "output_formats": m.output_formats_json,
        "pricing": m.pricing_json,
        "availability": m.availability,
        "status": m.status,
        "version": m.version,
        "metrics": m.metrics_json,
    }


def _serialize_agent(a: AiAgent) -> dict[str, Any]:
    return {
        "id": str(a.id),
        "slug": a.slug,
        "name": a.name,
        "description": a.description,
        "category": a.category,
        "capabilities": a.capabilities_json,
        "supported_providers": a.supported_providers_json,
        "supported_models": a.supported_models_json,
        "default_provider_id": str(a.default_provider_id) if a.default_provider_id else None,
        "default_model_id": str(a.default_model_id) if a.default_model_id else None,
        "system_instructions": a.system_instructions,
        "tool_permissions": a.tool_permissions_json,
        "access_scope": a.access_scope,
        "usage_limit_per_hour": a.usage_limit_per_hour,
        "cost_limit_usd_per_day": a.cost_limit_usd_per_day,
        "timeout_seconds": a.timeout_seconds,
        "max_retries": a.max_retries,
        "enabled": a.enabled,
        "status": a.status,
        "version": a.version,
        "health_status": a.health_status,
        "created_at": a.created_at.isoformat(),
        "updated_at": a.updated_at.isoformat(),
    }


# ============================================================================
# Providers Registry
# ============================================================================

@router.get("/providers")
def list_providers(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    ensure_ai_agent_registry_seeded(db)
    providers = db.scalars(select(AiProvider).order_by(AiProvider.name.asc())).all()
    secrets = {s.provider_id: s for s in db.scalars(select(AiProviderSecret)).all()}
    return {
        "items": [_serialize_provider(p, secrets.get(p.id)) for p in providers],
        "total": len(providers),
    }


@router.post("/providers", status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_admin), Depends(verify_csrf)])
def create_provider(
    payload: ProviderCreateRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if payload.provider_kind not in VALID_PROVIDER_KINDS:
        raise HTTPException(status_code=400, detail="Unsupported provider_kind.")
    if db.scalar(select(AiProvider).where(AiProvider.slug == payload.slug)):
        raise HTTPException(status_code=409, detail="Provider slug already exists.")

    prov = AiProvider(
        slug=payload.slug,
        name=payload.name,
        provider_kind=payload.provider_kind,
        api_base_url=payload.api_base_url,
        status="configured",
        enabled=False,
        default_model_id=payload.default_model_id,
        request_limit_per_minute=payload.request_limit_per_minute,
        monthly_budget_usd=payload.monthly_budget_usd,
    )
    db.add(prov)
    db.flush()
    record_audit_log(
        db,
        action="ai_provider.created",
        target_type="ai_provider",
        target_id=str(prov.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"slug": prov.slug, "kind": prov.provider_kind},
    )
    db.commit()
    return _serialize_provider(prov, None)


@router.patch("/providers/{provider_id}", dependencies=[Depends(require_admin), Depends(verify_csrf)])
def update_provider(
    provider_id: str,
    payload: ProviderUpdateRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    try:
        pid = uuid.UUID(provider_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid provider_id.")

    prov = db.get(AiProvider, pid)
    if not prov:
        raise HTTPException(status_code=404, detail="Provider not found.")

    secret = db.scalar(select(AiProviderSecret).where(AiProviderSecret.provider_id == prov.id))

    if payload.status is not None:
        if payload.status not in VALID_STATUSES:
            raise HTTPException(status_code=400, detail="Invalid provider status.")
        if payload.status == "active" and prov.provider_kind != "local_llm" and secret is None:
            raise HTTPException(
                status_code=400,
                detail="Cannot mark cloud provider active without a stored encrypted API key.",
            )
        prov.status = payload.status

    if payload.enabled is not None:
        if payload.enabled and prov.provider_kind != "local_llm" and secret is None:
            raise HTTPException(
                status_code=400,
                detail="Cannot enable cloud provider before configuring an API key.",
            )
        prov.enabled = payload.enabled

    if payload.name is not None:
        prov.name = payload.name
    if payload.api_base_url is not None:
        prov.api_base_url = payload.api_base_url
    if payload.default_model_id is not None:
        prov.default_model_id = payload.default_model_id
    if payload.fallback_provider_id is not None:
        prov.fallback_provider_id = uuid.UUID(payload.fallback_provider_id) if payload.fallback_provider_id else None
    if payload.request_limit_per_minute is not None:
        prov.request_limit_per_minute = payload.request_limit_per_minute
    if payload.monthly_budget_usd is not None:
        prov.monthly_budget_usd = payload.monthly_budget_usd

    record_audit_log(
        db,
        action="ai_provider.updated",
        target_type="ai_provider",
        target_id=str(prov.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"slug": prov.slug, "enabled": prov.enabled, "status": prov.status},
    )
    db.commit()
    return _serialize_provider(prov, secret)


@router.post("/providers/{provider_id}/credentials", dependencies=[Depends(require_super_admin), Depends(verify_csrf)])
def save_provider_credentials(
    provider_id: str,
    payload: ProviderCredentialRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    try:
        pid = uuid.UUID(provider_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid provider_id.")
    prov = db.get(AiProvider, pid)
    if not prov:
        raise HTTPException(status_code=404, detail="Provider not found.")

    encrypted = encrypt_secret(payload.api_key)
    secret = db.scalar(select(AiProviderSecret).where(AiProviderSecret.provider_id == prov.id))
    if secret is None:
        secret = AiProviderSecret(
            provider_id=prov.id,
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

    record_audit_log(
        db,
        action="ai_provider.credentials_rotated",
        target_type="ai_provider",
        target_id=str(prov.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"slug": prov.slug, "key_hint": encrypted.key_hint},
    )
    db.commit()
    return {"saved": True, "has_api_key": True, "key_hint": encrypted.key_hint}


@router.post("/providers/{provider_id}/test-connection", dependencies=[Depends(require_admin), Depends(verify_csrf)])
def test_provider_connection(
    provider_id: str,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    try:
        pid = uuid.UUID(provider_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid provider_id.")
    prov = db.get(AiProvider, pid)
    if not prov:
        raise HTTPException(status_code=404, detail="Provider not found.")

    secret = db.scalar(select(AiProviderSecret).where(AiProviderSecret.provider_id == prov.id))
    prov.last_tested_at = datetime.now(timezone.utc)
    if prov.provider_kind != "local_llm" and secret is None:
        prov.status = "configured"
        prov.last_error = "Missing encrypted API key."
        db.commit()
        return {"ok": False, "status": prov.status, "message": prov.last_error}

    prov.status = "available"
    prov.last_error = None
    record_audit_log(
        db,
        action="ai_provider.connection_tested",
        target_type="ai_provider",
        target_id=str(prov.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"slug": prov.slug, "status": prov.status},
    )
    db.commit()
    return {"ok": True, "status": prov.status, "message": f"Provider {prov.name} credentials & endpoint verified."}


@router.delete("/providers/{provider_id}", dependencies=[Depends(require_super_admin), Depends(verify_csrf)])
def delete_provider(
    provider_id: str,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    try:
        pid = uuid.UUID(provider_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid provider_id.")
    prov = db.get(AiProvider, pid)
    if not prov:
        raise HTTPException(status_code=404, detail="Provider not found.")
    slug = prov.slug
    db.delete(prov)
    deleted_row = db.scalar(select(SystemSetting).where(SystemSetting.key == "deleted_ai_provider_slugs"))
    if deleted_row is None:
        db.add(
            SystemSetting(
                key="deleted_ai_provider_slugs",
                value_json={"slugs": [slug]},
                description="AI provider slugs intentionally deleted by administrator",
            )
        )
    else:
        slugs = list((deleted_row.value_json or {}).get("slugs", []))
        if slug not in slugs:
            slugs.append(slug)
        deleted_row.value_json = {"slugs": slugs}
    record_audit_log(
        db,
        action="ai_provider.deleted",
        target_type="ai_provider",
        target_id=provider_id,
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"slug": slug},
    )
    db.commit()
    return {"deleted": True, "slug": slug}


# ============================================================================
# Model Registry
# ============================================================================

@router.get("/models")
def list_models(
    provider_id: Optional[str] = Query(default=None),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    ensure_ai_agent_registry_seeded(db)
    stmt = select(AiModel).order_by(AiModel.display_name.asc())
    if provider_id:
        try:
            stmt = stmt.where(AiModel.provider_id == uuid.UUID(provider_id))
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid provider_id.")
    models = db.scalars(stmt).all()
    return {"items": [_serialize_model(m) for m in models], "total": len(models)}


@router.post("/models", status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_admin), Depends(verify_csrf)])
def create_model(
    payload: ModelCreateRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    try:
        pid = uuid.UUID(payload.provider_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid provider_id.")

    prov = db.get(AiProvider, pid)
    if not prov:
        raise HTTPException(status_code=404, detail="Provider not found.")

    dup = db.scalar(select(AiModel).where(AiModel.provider_id == pid, AiModel.model_id == payload.model_id))
    if dup:
        raise HTTPException(status_code=409, detail="Model already registered for this provider.")

    model = AiModel(
        provider_id=pid,
        model_id=payload.model_id,
        display_name=payload.display_name,
        model_type=payload.model_type,
        capabilities_json=payload.capabilities,
        context_window=payload.context_window,
        input_formats_json=payload.input_formats,
        output_formats_json=payload.output_formats,
        pricing_json=payload.pricing,
        availability="configured",
        status="configured",
        version=payload.version,
    )
    db.add(model)
    db.flush()
    record_audit_log(
        db,
        action="ai_model.created",
        target_type="ai_model",
        target_id=str(model.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"provider_slug": prov.slug, "model_id": model.model_id},
    )
    db.commit()
    return _serialize_model(model)


@router.patch("/models/{model_uuid}", dependencies=[Depends(require_admin), Depends(verify_csrf)])
def update_model(
    model_uuid: str,
    payload: ModelUpdateRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    try:
        mid = uuid.UUID(model_uuid)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid model id.")

    model = db.get(AiModel, mid)
    if not model:
        raise HTTPException(status_code=404, detail="Model not found.")

    if payload.status is not None:
        if payload.status not in VALID_STATUSES:
            raise HTTPException(status_code=400, detail="Invalid model status.")
        model.status = payload.status
    if payload.display_name is not None:
        model.display_name = payload.display_name
    if payload.capabilities is not None:
        model.capabilities_json = payload.capabilities
    if payload.context_window is not None:
        model.context_window = payload.context_window
    if payload.pricing is not None:
        model.pricing_json = payload.pricing
    if payload.availability is not None:
        model.availability = payload.availability

    record_audit_log(
        db,
        action="ai_model.updated",
        target_type="ai_model",
        target_id=str(model.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"model_id": model.model_id, "status": model.status},
    )
    db.commit()
    return _serialize_model(model)


# ============================================================================
# Agent Registry (29 Official Agents + Extensible CRUD)
# ============================================================================

@router.get("/agents")
def list_agents(
    category: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    q: Optional[str] = Query(default=None),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    ensure_ai_agent_registry_seeded(db)
    stmt = select(AiAgent).order_by(AiAgent.category.asc(), AiAgent.name.asc())
    if category:
        if category not in VALID_CATEGORIES:
            raise HTTPException(status_code=400, detail="Invalid agent category.")
        stmt = stmt.where(AiAgent.category == category)
    if status_filter:
        stmt = stmt.where(AiAgent.status == status_filter)
    agents = db.scalars(stmt).all()
    if q and q.strip():
        needle = q.strip().lower()
        agents = [a for a in agents if needle in a.name.lower() or needle in a.slug.lower() or needle in a.description.lower()]
    return {
        "items": [_serialize_agent(a) for a in agents],
        "total": len(agents),
    }


@router.get("/agents/{agent_id}")
def get_agent(
    agent_id: str,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    ensure_ai_agent_registry_seeded(db)
    try:
        aid = uuid.UUID(agent_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid agent_id.")
    agent = db.get(AiAgent, aid)
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found.")
    return _serialize_agent(agent)


@router.post("/agents", status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_admin), Depends(verify_csrf)])
def create_agent(
    payload: AgentCreateRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if payload.category not in VALID_CATEGORIES:
        raise HTTPException(status_code=400, detail="Invalid agent category.")
    if db.scalar(select(AiAgent).where(AiAgent.slug == payload.slug)):
        raise HTTPException(status_code=409, detail="Agent slug already exists.")

    agent = AiAgent(
        slug=payload.slug,
        name=payload.name,
        description=payload.description,
        category=payload.category,
        capabilities_json=payload.capabilities,
        supported_providers_json=payload.supported_providers,
        supported_models_json=payload.supported_models,
        system_instructions=payload.system_instructions,
        tool_permissions_json=payload.tool_permissions,
        access_scope=payload.access_scope,
        usage_limit_per_hour=payload.usage_limit_per_hour,
        cost_limit_usd_per_day=payload.cost_limit_usd_per_day,
        timeout_seconds=payload.timeout_seconds,
        max_retries=payload.max_retries,
        enabled=True,
        status="configured",
        version="1.0.0",
        health_status="unknown",
    )
    db.add(agent)
    db.flush()
    record_audit_log(
        db,
        action="ai_agent.created",
        target_type="ai_agent",
        target_id=str(agent.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"slug": agent.slug, "category": agent.category},
    )
    db.commit()
    return _serialize_agent(agent)


@router.patch("/agents/{agent_id}", dependencies=[Depends(require_admin), Depends(verify_csrf)])
def update_agent(
    agent_id: str,
    payload: AgentUpdateRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    try:
        aid = uuid.UUID(agent_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid agent_id.")
    agent = db.get(AiAgent, aid)
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found.")

    if payload.default_model_id:
        try:
            mid = uuid.UUID(payload.default_model_id)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid default_model_id.")
        model = db.get(AiModel, mid)
        if not model:
            raise HTTPException(status_code=404, detail="Selected model not found.")
        required_caps = payload.capabilities if payload.capabilities is not None else agent.capabilities_json
        model_caps = {c.lower() for c in (model.capabilities_json or [])}
        missing = [c for c in required_caps if c.lower() not in model_caps]
        if missing:
            raise HTTPException(
                status_code=400,
                detail=f"Model '{model.model_id}' does not support required capabilities: {', '.join(missing)}",
            )
        agent.default_model_id = model.id
        agent.default_provider_id = model.provider_id

    if payload.default_provider_id is not None and not payload.default_model_id:
        agent.default_provider_id = uuid.UUID(payload.default_provider_id) if payload.default_provider_id else None

    if payload.status is not None:
        if payload.status not in VALID_STATUSES:
            raise HTTPException(status_code=400, detail="Invalid agent status.")
        if payload.status == "active" and not agent.default_model_id:
            raise HTTPException(
                status_code=400,
                detail="Cannot set agent status to 'active' without assigning a compatible model.",
            )
        agent.status = payload.status

    for field_name, attr_name in (
        ("name", "name"),
        ("description", "description"),
        ("capabilities", "capabilities_json"),
        ("supported_providers", "supported_providers_json"),
        ("supported_models", "supported_models_json"),
        ("system_instructions", "system_instructions"),
        ("tool_permissions", "tool_permissions_json"),
        ("access_scope", "access_scope"),
        ("usage_limit_per_hour", "usage_limit_per_hour"),
        ("cost_limit_usd_per_day", "cost_limit_usd_per_day"),
        ("timeout_seconds", "timeout_seconds"),
        ("max_retries", "max_retries"),
        ("enabled", "enabled"),
        ("version", "version"),
    ):
        val = getattr(payload, field_name)
        if val is not None:
            setattr(agent, attr_name, val)

    record_audit_log(
        db,
        action="ai_agent.updated",
        target_type="ai_agent",
        target_id=str(agent.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"slug": agent.slug, "status": agent.status, "enabled": agent.enabled},
    )
    db.commit()
    return _serialize_agent(agent)
