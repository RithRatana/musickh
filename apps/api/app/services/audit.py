"""Audit logging service for security-sensitive and administrative events."""

from __future__ import annotations

import uuid
from typing import Any, Optional
from sqlalchemy.orm import Session

from app.models.all_models import AuditLog


def record_audit_log(
    db: Session,
    action: str,
    target_type: str,
    target_id: Optional[str] = None,
    actor_user_id: Optional[uuid.UUID] = None,
    ip_address: Optional[str] = None,
    details: Optional[dict[str, Any]] = None,
) -> AuditLog:
    entry = AuditLog(
        actor_user_id=actor_user_id,
        action=action,
        target_type=target_type,
        target_id=target_id,
        ip_address=ip_address,
        details_json=details or {},
    )
    db.add(entry)
    return entry
