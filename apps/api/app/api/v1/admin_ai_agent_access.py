"""Admin API: manage external AI Assistant access keys (SUPER_ADMIN only for mutations).

This entire router is blocked for requests authenticated with an AI agent key,
so an agent can never mint, re-enable, or revoke keys for itself.
"""

from __future__ import annotations

import secrets
import uuid
from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.api.v1.deps import require_admin, require_super_admin, verify_csrf
from app.core.security import hash_token, verify_password
from app.db.session import get_db
from app.models.all_models import AuditLog, User
from app.services.ai_agent_access import (
    AGENT_KEY_PREFIX,
    ALWAYS_BLOCKED_PREFIXES,
    MAX_ACTIVE_AGENT_KEYS,
    load_agent_access_state,
    save_agent_access_state,
)
from app.services.audit import record_audit_log

router = APIRouter(prefix="/admin/ai-agent-access", tags=["admin-ai-agent-access"])


class AgentAccessToggleRequest(BaseModel):
    enabled: bool


class AgentKeyCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=80)
    scope: Literal["read", "write"] = "read"
    expires_in_days: int = Field(default=30, ge=1, le=90)
    current_password: str = Field(..., min_length=1, max_length=256)


def _safe_key(k: dict) -> dict:
    return {
        "id": k.get("id"),
        "name": k.get("name"),
        "token_hint": k.get("token_hint"),
        "scope": k.get("scope"),
        "created_by_email": k.get("created_by_email"),
        "created_at": k.get("created_at"),
        "expires_at": k.get("expires_at"),
        "revoked_at": k.get("revoked_at"),
        "last_used_at": k.get("last_used_at"),
        "last_used_ip": k.get("last_used_ip"),
        "request_count": int(k.get("request_count", 0)),
    }


@router.get("")
def get_agent_access(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    _, state = load_agent_access_state(db)
    activity = db.scalars(
        select(AuditLog)
        .where(AuditLog.action.like("ai_agent.%"))
        .order_by(desc(AuditLog.created_at))
        .limit(20)
    ).all()
    return {
        "enabled": state["enabled"],
        "key_prefix": AGENT_KEY_PREFIX,
        "max_active_keys": MAX_ACTIVE_AGENT_KEYS,
        "blocked_prefixes": list(ALWAYS_BLOCKED_PREFIXES),
        "keys": [_safe_key(k) for k in state["keys"]],
        "recent_activity": [
            {
                "id": str(a.id),
                "action": a.action,
                "details": a.details_json,
                "ip_address": a.ip_address,
                "created_at": a.created_at.isoformat(),
            }
            for a in activity
        ],
    }


@router.put("/settings", dependencies=[Depends(verify_csrf)])
def toggle_agent_access(
    body: AgentAccessToggleRequest,
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    row, state = load_agent_access_state(db)
    state["enabled"] = body.enabled
    save_agent_access_state(db, row, state)
    record_audit_log(
        db,
        action="ai_agent.access_toggled",
        target_type="system",
        target_id="ai_agent_access",
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"enabled": body.enabled},
    )
    db.commit()
    return {"enabled": body.enabled}


@router.post("/keys", status_code=status.HTTP_201_CREATED, dependencies=[Depends(verify_csrf)])
def create_agent_key(
    body: AgentKeyCreateRequest,
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    if not verify_password(body.current_password, admin.password_hash):
        raise HTTPException(status_code=401, detail="Password re-authentication failed.")

    row, state = load_agent_access_state(db)
    now = datetime.now(timezone.utc)
    active = [
        k for k in state["keys"]
        if not k.get("revoked_at") and (k.get("expires_at") or "") > now.isoformat()
    ]
    if len(active) >= MAX_ACTIVE_AGENT_KEYS:
        raise HTTPException(status_code=400, detail=f"Maximum of {MAX_ACTIVE_AGENT_KEYS} active AI agent keys reached.")

    raw_token = f"{AGENT_KEY_PREFIX}{secrets.token_urlsafe(32)}"
    token_hint = f"{raw_token[:14]}...{raw_token[-4:]}"
    key_id = str(uuid.uuid4())
    expires_at = now + timedelta(days=body.expires_in_days)
    keys = [dict(k) for k in state["keys"]]
    keys.insert(
        0,
        {
            "id": key_id,
            "name": body.name.strip(),
            "token_hash": hash_token(raw_token),
            "token_hint": token_hint,
            "scope": body.scope,
            "created_by": str(admin.id),
            "created_by_email": admin.email,
            "created_at": now.isoformat(),
            "expires_at": expires_at.isoformat(),
            "revoked_at": None,
            "last_used_at": None,
            "last_used_ip": None,
            "request_count": 0,
        },
    )
    state["keys"] = keys
    save_agent_access_state(db, row, state)
    record_audit_log(
        db,
        action="ai_agent.key_created",
        target_type="ai_agent_key",
        target_id=key_id,
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"name": body.name.strip(), "scope": body.scope, "token_hint": token_hint},
    )
    db.commit()
    return {
        "id": key_id,
        "name": body.name.strip(),
        "token": raw_token,  # Shown ONCE; stored only as a SHA-256 hash.
        "token_hint": token_hint,
        "scope": body.scope,
        "expires_at": expires_at.isoformat(),
    }


@router.delete("/keys/{key_id}", dependencies=[Depends(verify_csrf)])
def revoke_agent_key(
    key_id: str,
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    row, state = load_agent_access_state(db)
    keys = [dict(k) for k in state["keys"]]
    target = next((k for k in keys if k.get("id") == key_id), None)
    if target is None:
        raise HTTPException(status_code=404, detail="AI agent key not found.")
    if not target.get("revoked_at"):
        target["revoked_at"] = datetime.now(timezone.utc).isoformat()
    state["keys"] = keys
    save_agent_access_state(db, row, state)
    record_audit_log(
        db,
        action="ai_agent.key_revoked",
        target_type="ai_agent_key",
        target_id=key_id,
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"name": target.get("name")},
    )
    db.commit()
    return {"revoked": True, "id": key_id}
