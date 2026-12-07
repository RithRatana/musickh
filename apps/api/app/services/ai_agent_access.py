"""External AI Assistant Access Keys for the Admin API.

Lets a SUPER_ADMIN issue scoped, expiring, revocable API keys so an external AI
assistant (e.g. an MCP client, automation agent, or LLM tool-caller) can call
`/api/v1/admin/*` on behalf of the issuing administrator.

Security guarantees:
- Keys are shown once at creation and stored only as SHA-256 hashes.
- A global kill switch (`enabled`) disables every key instantly.
- `read` keys may only perform GET/HEAD; `write` keys may also mutate.
- Sensitive surfaces are ALWAYS blocked for agent keys regardless of scope
  (admin auth, account/password/MFA/tokens, admin accounts & roles, backups,
  provider credential uploads, session revocation, and this access module itself).
- Agent keys never satisfy `require_super_admin`.
- Every mutating agent request is written to the immutable audit log.
"""

from __future__ import annotations

import hmac
import uuid
from datetime import datetime, timezone
from typing import Any, Optional

from fastapi import HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_token
from app.models.all_models import SystemSetting, User
from app.services.audit import record_audit_log

AGENT_KEY_PREFIX = "mkh_agent_"
AGENT_ACCESS_SETTINGS_KEY = "admin_ai_agent_access"
VALID_AGENT_SCOPES = ("read", "write")
MAX_ACTIVE_AGENT_KEYS = 10

ADMIN_API_PREFIX = "/api/v1/admin"

# Always blocked for AI agent keys, regardless of scope.
ALWAYS_BLOCKED_PREFIXES: tuple[str, ...] = (
    "/api/v1/admin/ai-agent-access",
    "/api/v1/admin/auth",
    "/api/v1/admin/account",
    "/api/v1/admin/me",
    "/api/v1/admin/admin-accounts",
    "/api/v1/admin/roles",
    "/api/v1/admin/backups",
    "/api/v1/admin/security-center/sessions",
    "/api/v1/admin/settings/admin_",
    "/api/v1/admin/extended/integrations-vault",
)
ALWAYS_BLOCKED_SUFFIXES: tuple[str, ...] = ("/credentials",)

# system_settings keys that must never be listed back through generic settings APIs.
SENSITIVE_SETTING_PREFIXES: tuple[str, ...] = (
    "admin_pat:",
    AGENT_ACCESS_SETTINGS_KEY,
    "vault_integration:",
    "vault_custom_service:",
)


def is_sensitive_setting_key(key: str) -> bool:
    return any(key.startswith(p) for p in SENSITIVE_SETTING_PREFIXES)


def is_agent_request_allowed(method: str, path: str, scope: str) -> tuple[bool, str]:
    """Pure authorization decision for an AI agent key request."""
    clean_path = path.rstrip("/") or "/"
    method_u = (method or "").upper()

    if not clean_path.startswith(ADMIN_API_PREFIX):
        return False, "AI agent keys may only call Admin API endpoints."
    for prefix in ALWAYS_BLOCKED_PREFIXES:
        if clean_path == prefix or clean_path.startswith(prefix.rstrip("/") + "/") or (
            prefix.endswith("_") and clean_path.startswith(prefix)
        ):
            return False, "This endpoint is restricted and cannot be accessed by AI agent keys."
    if any(clean_path.endswith(s) for s in ALWAYS_BLOCKED_SUFFIXES):
        return False, "Credential management cannot be performed by AI agent keys."

    if scope not in VALID_AGENT_SCOPES:
        return False, "AI agent key has an invalid scope."
    if method_u in ("GET", "HEAD", "OPTIONS"):
        return True, "ok"
    if scope == "write":
        return True, "ok"
    return False, "This AI agent key is read-only."


def load_agent_access_state(db: Session) -> tuple[Optional[SystemSetting], dict[str, Any]]:
    row = db.scalar(select(SystemSetting).where(SystemSetting.key == AGENT_ACCESS_SETTINGS_KEY))
    data = row.value_json if row is not None and isinstance(row.value_json, dict) else {}
    return row, {"enabled": bool(data.get("enabled", False)), "keys": list(data.get("keys", []))}


def save_agent_access_state(db: Session, row: Optional[SystemSetting], state: dict[str, Any]) -> SystemSetting:
    value = {"enabled": bool(state.get("enabled", False)), "keys": [dict(k) for k in state.get("keys", [])]}
    if row is None:
        row = SystemSetting(
            key=AGENT_ACCESS_SETTINGS_KEY,
            value_json=value,
            description="External AI assistant Admin API access keys (hashed)",
        )
        db.add(row)
    else:
        row.value_json = value
    db.flush()
    return row


def _parse_dt(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    try:
        dt = datetime.fromisoformat(value)
    except ValueError:
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def authenticate_agent_key(db: Session, request: Request, raw_token: str) -> User:
    row, state = load_agent_access_state(db)
    if not state["enabled"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="AI agent access is disabled by administrator.")

    token_hash = hash_token(raw_token)
    keys = [dict(k) for k in state["keys"]]
    match = next((k for k in keys if hmac.compare_digest(str(k.get("token_hash", "")), token_hash)), None)
    if match is None or match.get("revoked_at"):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or revoked AI agent key.")

    expires_at = _parse_dt(match.get("expires_at"))
    now = datetime.now(timezone.utc)
    if expires_at is None or expires_at < now:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="AI agent key has expired.")

    allowed, reason = is_agent_request_allowed(request.method, request.url.path, str(match.get("scope", "")))
    if not allowed:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=reason)

    try:
        owner_id = uuid.UUID(str(match.get("created_by")))
    except ValueError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid AI agent key owner.")
    owner = db.scalar(select(User).where(User.id == owner_id, User.deleted_at.is_(None)))
    if owner is None or not owner.is_active or owner.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="AI agent key owner is no longer an active administrator.")

    client_ip = request.client.host if request.client else None
    match["last_used_at"] = now.isoformat()
    match["last_used_ip"] = client_ip
    match["request_count"] = int(match.get("request_count", 0)) + 1
    state["keys"] = keys
    save_agent_access_state(db, row, state)

    if request.method.upper() not in ("GET", "HEAD", "OPTIONS"):
        record_audit_log(
            db,
            action="ai_agent.request",
            target_type="ai_agent_key",
            target_id=str(match.get("id")),
            actor_user_id=owner.id,
            ip_address=client_ip,
            details={
                "agent_name": match.get("name"),
                "method": request.method.upper(),
                "path": request.url.path,
            },
        )
    db.commit()

    request.state.session_id = f"agent:{match.get('id')}"
    request.state.auth_via_agent_key = True
    request.state.agent_key_id = str(match.get("id"))
    return owner
