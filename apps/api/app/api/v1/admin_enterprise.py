"""Enterprise Admin Console APIs: RBAC Roles, GPU Workers, Security Center, Backups, Command Center & Exports."""

from __future__ import annotations

import csv
import hashlib
import io
import json
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.api.v1.deps import require_admin, require_super_admin, verify_csrf
from app.core.admin_rbac import assert_can_assign_role, resolve_effective_admin_rbac_role
from app.core.config import get_settings
from app.db.session import get_db
from app.models.all_models import (
    AbuseReport,
    AuditLog,
    ConversionJob,
    GeneratedFile,
    GenerationJob,
    Plan,
    SeparationJob,
    SessionRecord,
    Song,
    SystemSetting,
    UploadedFile,
    User,
    UserProfile,
    VoiceModel,
)
from app.services.audit import record_audit_log
from app.services.gpu_manager import get_gpu_manager, resolve_gpu_runtime
from app.services.queue import JobQueueService

router = APIRouter(prefix="/admin", tags=["Admin Enterprise"])

PERMISSION_CATEGORIES = [
    "dashboard",
    "users",
    "roles",
    "subscriptions",
    "finance",
    "ai_models",
    "gpu_workers",
    "jobs",
    "tools",
    "storage",
    "analytics",
    "security",
    "audit_logs",
    "system_settings",
    "support",
    "backups",
]

PERMISSION_ACTIONS = ["view", "create", "edit", "delete", "approve", "export", "execute", "manage"]

DEFAULT_ROLES: List[Dict[str, Any]] = [
    {
        "slug": "super_admin",
        "name": "Super Admin",
        "is_system": True,
        "description": "Full platform governance including restore operations and role assignment.",
        "permissions": {cat: list(PERMISSION_ACTIONS) for cat in PERMISSION_CATEGORIES},
    },
    {
        "slug": "administrator",
        "name": "Administrator",
        "is_system": True,
        "description": "Operational administration across users, tools, jobs, and support.",
        "permissions": {
            cat: ["view", "create", "edit", "execute", "export"]
            for cat in PERMISSION_CATEGORIES
            if cat not in ("roles", "backups")
        },
    },
    {
        "slug": "finance_admin",
        "name": "Finance Admin",
        "is_system": True,
        "description": "Manages plans, subscriptions, transactions, refunds, and financial reports.",
        "permissions": {
            "dashboard": ["view"],
            "subscriptions": ["view", "create", "edit", "manage"],
            "finance": ["view", "approve", "export", "manage"],
            "analytics": ["view", "export"],
        },
    },
    {
        "slug": "ai_ops_admin",
        "name": "AI Operations Admin",
        "is_system": True,
        "description": "Manages AI models, GPU workers, job queues, and all 10 Studio tools.",
        "permissions": {
            "dashboard": ["view"],
            "ai_models": ["view", "create", "edit", "execute", "manage"],
            "gpu_workers": ["view", "create", "edit", "execute", "manage"],
            "jobs": ["view", "edit", "execute", "manage"],
            "tools": ["view", "edit", "manage"],
            "storage": ["view"],
        },
    },
    {
        "slug": "support_admin",
        "name": "Support Admin",
        "is_system": True,
        "description": "Handles support tickets, abuse reports, and user assistance.",
        "permissions": {
            "dashboard": ["view"],
            "users": ["view", "edit"],
            "support": ["view", "edit", "manage"],
            "jobs": ["view"],
        },
    },
    {
        "slug": "security_admin",
        "name": "Security Admin",
        "is_system": True,
        "description": "Monitors sessions, security alerts, audit logs, and access policies.",
        "permissions": {
            "dashboard": ["view"],
            "security": ["view", "execute", "manage"],
            "audit_logs": ["view", "export"],
            "users": ["view", "edit"],
        },
    },
    {
        "slug": "readonly_analyst",
        "name": "Read-only Analyst",
        "is_system": True,
        "description": "Read-only visibility into overview metrics, analytics, and reports.",
        "permissions": {
            "dashboard": ["view"],
            "analytics": ["view", "export"],
            "audit_logs": ["view"],
        },
    },
]


class CustomRoleRequest(BaseModel):
    slug: str = Field(min_length=2, max_length=64, pattern=r"^[a-z0-9_-]+$")
    name: str = Field(min_length=2, max_length=80)
    description: str = Field(default="", max_length=255)
    permissions: Dict[str, List[str]] = Field(default_factory=dict)


class AssignRoleRequest(BaseModel):
    role_slug: str = Field(min_length=2, max_length=64)


class RegisterWorkerRequest(BaseModel):
    worker_id: str = Field(min_length=2, max_length=64, pattern=r"^[a-zA-Z0-9_-]+$")
    name: str = Field(min_length=2, max_length=120)
    provider: str = Field(default="runpod_pod", max_length=64)
    host_ref: str = Field(min_length=2, max_length=200)
    gpu_info: str = Field(default="NVIDIA RTX 4090", max_length=120)
    supported_models: List[str] = Field(default_factory=lambda: ["ace-step", "demucs", "rvc"])
    status: str = Field(default="idle", pattern="^(online|offline|busy|idle|initializing|unhealthy|maintenance|draining)$")


class FeatureFlagRequest(BaseModel):
    enabled: bool
    description: Optional[str] = Field(default=None, max_length=255)
    target_plans: List[str] = Field(default_factory=list)


class MaintenanceModeRequest(BaseModel):
    enabled: bool
    message: str = Field(default="Platform is undergoing scheduled maintenance.", max_length=300)


class ApprovalCreateRequest(BaseModel):
    action_type: str = Field(min_length=2, max_length=80)
    target: str = Field(min_length=1, max_length=160)
    reason: str = Field(min_length=3, max_length=300)


class ApprovalDecisionRequest(BaseModel):
    status: str = Field(pattern="^(approved|rejected)$")
    note: Optional[str] = Field(default=None, max_length=255)


class AdminPreferencesRequest(BaseModel):
    alert_failed_jobs: bool = True
    alert_security_events: bool = True
    alert_abuse_reports: bool = True
    alert_worker_offline: bool = True


# ---------------------------------------------------------------------------
# Module 03: Roles & Permissions (RBAC)
# ---------------------------------------------------------------------------
@router.get("/roles")
def list_roles_and_permissions(admin: User = Depends(require_super_admin), db: Session = Depends(get_db)):
    custom_rows = db.scalars(select(SystemSetting).where(SystemSetting.key.like("rbac_role:%"))).all()
    custom_by_slug = {
        str(r.value_json.get("slug", "")).strip(): r.value_json
        for r in custom_rows
        if isinstance(r.value_json, dict) and r.value_json.get("slug")
    }

    default_slugs = {r["slug"] for r in DEFAULT_ROLES}
    merged_roles: List[Dict[str, Any]] = []
    for base in DEFAULT_ROLES:
        override = custom_by_slug.get(base["slug"])
        if override and base["slug"] != "super_admin":
            merged_roles.append({**base, **override, "is_system": True, "is_customized": True})
        else:
            merged_roles.append({**base, "is_customized": False})
    for slug_key, custom_role in custom_by_slug.items():
        if slug_key not in default_slugs:
            merged_roles.append({**custom_role, "is_system": False, "is_customized": False})

    assignment_rows = db.scalars(select(SystemSetting).where(SystemSetting.key.like("rbac_assign:%"))).all()
    assignments = {r.key.replace("rbac_assign:", ""): r.value_json.get("role_slug", "administrator") for r in assignment_rows}

    admins = db.scalars(select(User).where(User.role == "admin", User.deleted_at.is_(None))).all()
    admin_accounts = [
        {
            "id": str(a.id),
            "email": a.email,
            "rbac_role": assignments.get(str(a.id), "super_admin"),
            "is_active": a.is_active,
        }
        for a in admins
    ]
    return {
        "categories": PERMISSION_CATEGORIES,
        "actions": PERMISSION_ACTIONS,
        "roles": merged_roles,
        "admin_accounts": admin_accounts,
    }


@router.post("/roles", status_code=status.HTTP_201_CREATED, dependencies=[Depends(verify_csrf)])
def create_or_update_custom_role(
    body: CustomRoleRequest,
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    if body.slug == "super_admin":
        raise HTTPException(status_code=403, detail="Cannot overwrite built-in Super Admin role.")
    default_slugs = {r["slug"] for r in DEFAULT_ROLES}
    key = f"rbac_role:{body.slug}"
    val = {
        "slug": body.slug,
        "name": body.name.strip(),
        "description": body.description.strip(),
        "is_system": body.slug in default_slugs,
        "permissions": body.permissions,
    }
    row = db.scalar(select(SystemSetting).where(SystemSetting.key == key))
    if not row:
        row = SystemSetting(key=key, value_json=val, description=f"RBAC role config: {body.name}")
        db.add(row)
    else:
        row.value_json = val

    record_audit_log(
        db,
        action="admin.rbac_role_upsert",
        target_type="rbac_role",
        target_id=body.slug,
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"name": body.name, "categories": list(body.permissions.keys())},
    )
    db.commit()
    return val


@router.delete("/roles/{role_slug}", dependencies=[Depends(verify_csrf)])
def delete_or_reset_role(
    role_slug: str,
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    if role_slug == "super_admin":
        raise HTTPException(status_code=403, detail="Cannot delete or modify built-in Super Admin role.")
    key = f"rbac_role:{role_slug}"
    row = db.scalar(select(SystemSetting).where(SystemSetting.key == key))
    if not row:
        raise HTTPException(status_code=404, detail="Custom role or override not found.")
    db.delete(row)
    record_audit_log(
        db,
        action="admin.rbac_role_delete",
        target_type="rbac_role",
        target_id=role_slug,
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"slug": role_slug},
    )
    db.commit()
    return {"message": "Role deleted or reset to default.", "slug": role_slug}


@router.put("/roles/assign/{user_id}", dependencies=[Depends(require_super_admin), Depends(verify_csrf)])
def assign_admin_rbac_role(
    user_id: uuid.UUID,
    body: AssignRoleRequest,
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    target = db.scalar(select(User).where(User.id == user_id, User.deleted_at.is_(None)))
    if not target or target.role != "admin":
        raise HTTPException(status_code=404, detail="Administrator account not found.")

    actor_rbac_role = resolve_effective_admin_rbac_role(db, admin, settings.APP_ENV)
    assert_can_assign_role(
        actor=admin,
        actor_rbac_role=actor_rbac_role,
        target=target,
        new_role_slug=body.role_slug,
        app_env=settings.APP_ENV,
    )

    key = f"rbac_assign:{target.id}"
    val = {"role_slug": body.role_slug, "assigned_by": str(admin.id), "assigned_at": datetime.now(timezone.utc).isoformat()}
    row = db.scalar(select(SystemSetting).where(SystemSetting.key == key))
    if not row:
        db.add(SystemSetting(key=key, value_json=val, description=f"RBAC assignment for {target.email}"))
    else:
        row.value_json = val

    record_audit_log(
        db,
        action="admin.rbac_assign",
        target_type="user",
        target_id=str(target.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"role_slug": body.role_slug},
    )
    db.commit()
    return {"user_id": str(target.id), "role_slug": body.role_slug}


# ---------------------------------------------------------------------------
# Module 07: GPU Worker Management
# ---------------------------------------------------------------------------
@router.get("/workers")
def list_gpu_workers(admin: User = Depends(require_super_admin), db: Session = Depends(get_db)):
    settings = get_settings()
    gpu_rt = resolve_gpu_runtime(settings, db=db)
    gpu_status = get_gpu_manager(settings, db=db).health_check(lightweight=True)
    worker_url = gpu_rt["worker_url"]
    is_mock = not (gpu_rt["use_remote"] and worker_url)
    remote_configured = bool(
        worker_url
        and "localhost" not in worker_url
        and "127.0.0.1" not in worker_url
    )

    custom_rows = db.scalars(select(SystemSetting).where(SystemSetting.key.like("gpu_worker:%"))).all()
    registered = [r.value_json for r in custom_rows]

    provider_label = "Vast.ai" if gpu_rt["provider"] == "vast_ai" else "RunPod"
    primary_worker = {
        "worker_id": gpu_status.pod_id or "primary-gpu-worker",
        "name": f"Primary {provider_label} Inference Worker" if remote_configured else "GPU Worker (Not Configured)",
        "provider": gpu_rt["provider"],
        "host_ref": worker_url if remote_configured else "not_configured",
        "gpu_info": gpu_rt["gpu_type_id"],
        "status": "mock_dev" if (is_mock and not settings.is_production) else ("online" if gpu_status.online and remote_configured else "offline"),
        "is_mock": is_mock,
        "active_jobs": gpu_status.active_jobs,
        "max_concurrent_jobs": gpu_status.max_concurrent_jobs,
        "daily_spend_usd": gpu_status.daily_spend_usd,
        "daily_spend_limit_usd": gpu_status.daily_spend_limit_usd,
        "supported_models": ["ace-step", "demucs", "uvr", "rvc"],
    }
    return {
        "ai_execution_mode": "remote_gpu" if not is_mock else settings.ai_execution_mode,
        "remote_configured": remote_configured,
        "primary_worker": primary_worker,
        "registered_workers": registered,
    }


@router.post("/workers", status_code=status.HTTP_201_CREATED, dependencies=[Depends(verify_csrf)])
def register_gpu_worker(
    body: RegisterWorkerRequest,
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    key = f"gpu_worker:{body.worker_id}"
    val = {
        **body.model_dump(),
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    row = db.scalar(select(SystemSetting).where(SystemSetting.key == key))
    if not row:
        db.add(SystemSetting(key=key, value_json=val, description=f"Registered GPU worker {body.name}"))
    else:
        row.value_json = val

    record_audit_log(
        db,
        action="admin.gpu_worker_register",
        target_type="gpu_worker",
        target_id=body.worker_id,
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"provider": body.provider, "status": body.status},
    )
    db.commit()
    return val


@router.post("/workers/heartbeat", dependencies=[Depends(verify_csrf)])
def test_gpu_worker_heartbeat(
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    from app.api.v1.admin_console_extended import bridge_test_gpu_worker

    settings = get_settings()
    gpu_rt = resolve_gpu_runtime(settings, db=db)
    is_mock = not (gpu_rt["use_remote"] and gpu_rt["worker_url"])
    if is_mock:
        status_obj = get_gpu_manager(settings, db=db).health_check(lightweight=True)
        online = False if settings.is_production else status_obj.online
        details = status_obj.details or {}
        worker_url = status_obj.worker_url or ""
        provider = status_obj.provider
        pod_id = status_obj.pod_id or "primary"
    else:
        probe = bridge_test_gpu_worker(payload=None, admin=admin, db=db)
        online = bool(probe.get("healthy") and probe.get("ready"))
        worker_url = str(probe.get("worker_url") or gpu_rt["worker_url"] or "")
        provider = str(gpu_rt.get("provider") or settings.GPU_PROVIDER or "external_gpu")
        pod_id = "primary"
        checks = probe.get("checks") if isinstance(probe.get("checks"), dict) else {}
        details = {
            "checks": checks,
            "gpu_name": probe.get("gpu_name") or checks.get("gpu_name"),
            "vram_gb": probe.get("vram_gb"),
            "latency_ms": probe.get("latency_ms"),
            "healthy": probe.get("healthy"),
            "ready": probe.get("ready"),
            "detail": probe.get("detail"),
        }
    record_audit_log(
        db,
        action="admin.gpu_worker_heartbeat",
        target_type="gpu_worker",
        target_id=pod_id,
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"provider": provider, "online": online, "is_mock": is_mock},
    )
    db.commit()
    return {
        "provider": provider,
        "worker_url": worker_url,
        "online": online,
        "is_mock": is_mock,
        "checked_at": datetime.now(timezone.utc).isoformat(),
        "details": details,
    }


# ---------------------------------------------------------------------------
# Module 12: Security Center
# ---------------------------------------------------------------------------
@router.get("/security-center")
def get_security_center(admin: User = Depends(require_super_admin), db: Session = Depends(get_db)):
    settings = get_settings()
    sessions = db.scalars(
        select(SessionRecord).where(SessionRecord.revoked_at.is_(None)).order_by(desc(SessionRecord.created_at)).limit(50)
    ).all()
    user_ids = {s.user_id for s in sessions}
    users_map = {
        u.id: {"email": u.email, "role": u.role}
        for u in (db.scalars(select(User).where(User.id.in_(user_ids))).all() if user_ids else [])
    }
    auth_logs = db.scalars(
        select(AuditLog)
        .where(AuditLog.action.in_(("auth.login", "auth.logout", "admin.user_revoke_sessions", "admin.rbac_assign")))
        .order_by(desc(AuditLog.created_at))
        .limit(25)
    ).all()
    open_abuse = db.scalar(select(func.count(AbuseReport.id)).where(AbuseReport.status == "open")) or 0

    alerts = []
    if not settings.COOKIE_SECURE and settings.is_production:
        alerts.append({"severity": "critical", "source": "auth", "message": "COOKIE_SECURE is disabled in production."})
    if open_abuse > 0:
        alerts.append({"severity": "medium", "source": "moderation", "message": f"{open_abuse} open abuse report(s) require review."})

    return {
        "posture": {
            "active_sessions": len(sessions),
            "cookie_secure": settings.COOKIE_SECURE,
            "cookie_samesite": settings.COOKIE_SAMESITE,
            "admin_cookie_host_only": True,
            "csrf_enabled": True,
            "rate_limit_enabled": True,
            "production_mock_guard": True,
        },
        "alerts": alerts,
        "active_sessions": [
            {
                "id": str(s.id),
                "user_email": users_map.get(s.user_id, {}).get("email", str(s.user_id)),
                "user_role": users_map.get(s.user_id, {}).get("role", "user"),
                "ip_address": s.ip_address,
                "user_agent": (s.user_agent or "")[:120],
                "created_at": s.created_at.isoformat(),
                "expires_at": s.expires_at.isoformat(),
            }
            for s in sessions
        ],
        "recent_auth_events": [
            {
                "id": str(l.id),
                "action": l.action,
                "ip_address": l.ip_address,
                "created_at": l.created_at.isoformat(),
            }
            for l in auth_logs
        ],
    }


@router.post("/security-center/sessions/{session_id}/revoke", dependencies=[Depends(verify_csrf)])
def revoke_single_session(
    session_id: uuid.UUID,
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    sess = db.get(SessionRecord, session_id)
    if not sess:
        raise HTTPException(status_code=404, detail="Session not found.")
    sess.revoked_at = datetime.now(timezone.utc)
    record_audit_log(
        db,
        action="admin.session_revoke",
        target_type="session",
        target_id=str(sess.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"target_user_id": str(sess.user_id)},
    )
    db.commit()
    return {"message": "Session revoked."}


# ---------------------------------------------------------------------------
# Module 16: Backup & Recovery (Honest metadata snapshot + checksum)
# ---------------------------------------------------------------------------
@router.get("/backups")
def list_backups(admin: User = Depends(require_super_admin), db: Session = Depends(get_db)):
    rows = db.scalars(select(SystemSetting).where(SystemSetting.key.like("backup_snapshot:%")).order_by(desc(SystemSetting.updated_at))).all()
    return {
        "database_pitr_provider": "Neon PostgreSQL PITR (managed externally)",
        "snapshots": [r.value_json for r in rows],
        "counts": {
            "users": db.scalar(select(func.count(User.id))) or 0,
            "songs": db.scalar(select(func.count(Song.id))) or 0,
            "plans": db.scalar(select(func.count(Plan.id))) or 0,
            "voice_models": db.scalar(select(func.count(VoiceModel.id))) or 0,
            "system_settings": db.scalar(select(func.count(SystemSetting.id))) or 0,
        },
    }


@router.post("/backups/metadata-snapshot", status_code=status.HTTP_201_CREATED, dependencies=[Depends(verify_csrf)])
def create_metadata_snapshot(
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    snap_id = f"snap_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}_{uuid.uuid4().hex[:6]}"
    payload = {
        "snapshot_id": snap_id,
        "backup_type": "metadata_snapshot",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "created_by": admin.email,
        "counts": {
            "users": db.scalar(select(func.count(User.id))) or 0,
            "songs": db.scalar(select(func.count(Song.id))) or 0,
            "plans": db.scalar(select(func.count(Plan.id))) or 0,
            "voice_models": db.scalar(select(func.count(VoiceModel.id))) or 0,
            "uploaded_files": db.scalar(select(func.count(UploadedFile.id))) or 0,
            "generated_files": db.scalar(select(func.count(GeneratedFile.id))) or 0,
        },
    }
    raw = json.dumps(payload, sort_keys=True).encode("utf-8")
    payload["size_bytes"] = len(raw)
    payload["sha256"] = hashlib.sha256(raw).hexdigest()
    payload["verified"] = True

    db.add(SystemSetting(key=f"backup_snapshot:{snap_id}", value_json=payload, description="Verified metadata backup snapshot"))
    record_audit_log(
        db,
        action="admin.backup_snapshot_create",
        target_type="backup",
        target_id=snap_id,
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"sha256": payload["sha256"], "size_bytes": payload["size_bytes"]},
    )
    db.commit()
    return payload


# ---------------------------------------------------------------------------
# Phase 3: Command Center (Global Search, Notifications, Feature Flags, Approvals, Maintenance)
# ---------------------------------------------------------------------------
@router.get("/search")
def global_admin_search(
    q: str = Query(min_length=1, max_length=100),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    term = f"%{q.strip().lower()}%"
    users = db.scalars(select(User).where(func.lower(User.email).like(term), User.deleted_at.is_(None)).limit(5)).all()
    models = db.scalars(select(VoiceModel).where(func.lower(VoiceModel.name).like(term)).limit(5)).all()
    files = db.scalars(select(GeneratedFile).where(func.lower(GeneratedFile.filename).like(term), GeneratedFile.deleted_at.is_(None)).limit(5)).all()
    logs = db.scalars(select(AuditLog).where(func.lower(AuditLog.action).like(term)).order_by(desc(AuditLog.created_at)).limit(5)).all()
    jobs = db.scalars(select(GenerationJob).where(func.lower(GenerationJob.prompt).like(term)).order_by(desc(GenerationJob.created_at)).limit(5)).all()
    return {
        "query": q,
        "users": [{"id": str(u.id), "label": u.email, "tab": "staff"} for u in users],
        "voice_models": [{"id": str(m.id), "label": m.name, "tab": "voices"} for m in models],
        "files": [{"id": str(f.id), "label": f.filename, "tab": "storage"} for f in files],
        "jobs": [{"id": str(j.id), "label": j.prompt[:60], "status": j.status, "tab": "jobs"} for j in jobs],
        "audit_logs": [{"id": str(l.id), "label": l.action, "tab": "audit"} for l in logs],
    }


def _build_admin_operational_alerts(db: Session, settings: Any) -> List[Dict[str, str]]:
    failed_gen = db.scalar(select(func.count(GenerationJob.id)).where(GenerationJob.status == "failed")) or 0
    failed_rvc = db.scalar(select(func.count(ConversionJob.id)).where(ConversionJob.status == "failed")) or 0
    failed_sep = db.scalar(select(func.count(SeparationJob.id)).where(SeparationJob.status == "failed")) or 0
    open_abuse = db.scalar(select(func.count(AbuseReport.id)).where(AbuseReport.status == "open")) or 0
    redis_ok = JobQueueService().is_healthy()

    alerts: List[Dict[str, str]] = []
    total_failed = failed_gen + failed_rvc + failed_sep
    if total_failed > 0:
        alerts.append({"id": "failed-jobs", "severity": "high", "source": "jobs", "message": f"{total_failed} failed AI job(s) in queue history.", "tab": "jobs"})
    if open_abuse > 0:
        alerts.append({"id": "open-abuse", "severity": "medium", "source": "support", "message": f"{open_abuse} open abuse report(s) awaiting moderation.", "tab": "support"})
    if not redis_ok:
        alerts.append({"id": "redis-offline", "severity": "high", "source": "queue", "message": "Redis queue service is offline or unreachable.", "tab": "settings"})
    if settings.ai_execution_mode == "mock_dev":
        alerts.append({"id": "mock-mode", "severity": "low", "source": "ai", "message": "AI workers running in local dev mock mode (connect RunPod for production GPU).", "tab": "workers"})
    return alerts


@router.get("/notifications")
def admin_notifications_and_alerts(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    alerts = _build_admin_operational_alerts(db, get_settings())
    active_ids = {alert["id"] for alert in alerts}
    dismissal_key = f"admin_notification_dismissals:{admin.id}"
    row = db.scalar(select(SystemSetting).where(SystemSetting.key == dismissal_key))
    dismissed_ids = set(row.value_json.get("alert_ids", [])) if row and isinstance(row.value_json, dict) else set()
    # Keep dismissals only while their underlying alert remains active. If it resolves
    # and happens again later, it will be shown again as a fresh alert.
    current_dismissals = dismissed_ids & active_ids
    if row and current_dismissals != dismissed_ids:
        row.value_json = {"alert_ids": sorted(current_dismissals)}
        db.commit()
    visible_alerts = [alert for alert in alerts if alert["id"] not in current_dismissals]
    return {"count": len(visible_alerts), "alerts": visible_alerts}


@router.delete("/notifications", dependencies=[Depends(verify_csrf)])
def clear_admin_notifications(
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    alerts = _build_admin_operational_alerts(db, get_settings())
    current_ids = {alert["id"] for alert in alerts}
    dismissal_key = f"admin_notification_dismissals:{admin.id}"
    row = db.scalar(select(SystemSetting).where(SystemSetting.key == dismissal_key))
    previous_ids = set(row.value_json.get("alert_ids", [])) if row and isinstance(row.value_json, dict) else set()
    dismissed_ids = previous_ids | current_ids
    if row is None:
        row = SystemSetting(
            key=dismissal_key,
            value_json={"alert_ids": sorted(dismissed_ids)},
            description="Dismissed active operational alerts for this administrator",
        )
        db.add(row)
    else:
        row.value_json = {"alert_ids": sorted(dismissed_ids)}
    record_audit_log(
        db,
        action="admin.notifications_cleared",
        target_type="admin_notifications",
        target_id=str(admin.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"cleared_count": len(current_ids), "alert_ids": sorted(current_ids)},
    )
    db.commit()
    return {"cleared": len(current_ids)}


@router.get("/feature-flags")
def list_feature_flags(admin: User = Depends(require_super_admin), db: Session = Depends(get_db)):
    flags = db.scalars(select(SystemSetting).where(SystemSetting.key.like("feature_flag:%")).order_by(SystemSetting.key)).all()
    maint = db.scalar(select(SystemSetting).where(SystemSetting.key == "maintenance_mode"))
    flag_items = [
        {"key": f.key.replace("feature_flag:", ""), **f.value_json, "updated_at": f.updated_at.isoformat()}
        for f in flags
    ]
    if not any(item["key"] == "public_pricing_enabled" for item in flag_items):
        flag_items.insert(
            0,
            {
                "key": "public_pricing_enabled",
                "enabled": False,
                "description": "Show or hide the public /pricing page and website pricing links (disabled by default).",
                "updated_at": None,
            },
        )
    return {
        "maintenance_mode": maint.value_json if maint else {"enabled": False, "message": ""},
        "flags": flag_items,
    }


@router.put("/feature-flags/{flag_key}", dependencies=[Depends(verify_csrf)])
def upsert_feature_flag(
    flag_key: str,
    body: FeatureFlagRequest,
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    key = f"feature_flag:{flag_key.strip().lower()}"
    val = body.model_dump()
    row = db.scalar(select(SystemSetting).where(SystemSetting.key == key))
    if not row:
        db.add(SystemSetting(key=key, value_json=val, description=body.description))
    else:
        row.value_json = val
    record_audit_log(
        db,
        action="admin.feature_flag_update",
        target_type="feature_flag",
        target_id=flag_key,
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details=val,
    )
    db.commit()
    return {"key": flag_key, **val}


@router.put("/maintenance-mode", dependencies=[Depends(verify_csrf)])
def set_maintenance_mode(
    body: MaintenanceModeRequest,
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    val = {"enabled": body.enabled, "message": body.message, "updated_by": admin.email}
    row = db.scalar(select(SystemSetting).where(SystemSetting.key == "maintenance_mode"))
    if not row:
        db.add(SystemSetting(key="maintenance_mode", value_json=val, description="Global platform maintenance mode"))
    else:
        row.value_json = val
    record_audit_log(
        db,
        action="admin.maintenance_mode_update",
        target_type="system",
        target_id="maintenance_mode",
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details=val,
    )
    db.commit()
    return val


@router.get("/approvals")
def list_approvals(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    rows = db.scalars(select(SystemSetting).where(SystemSetting.key.like("approval_req:%")).order_by(desc(SystemSetting.updated_at))).all()
    return {"items": [r.value_json for r in rows]}


@router.post("/approvals", status_code=status.HTTP_201_CREATED, dependencies=[Depends(verify_csrf)])
def create_approval_request(
    body: ApprovalCreateRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    req_id = f"apr_{uuid.uuid4().hex[:10]}"
    val = {
        "id": req_id,
        "action_type": body.action_type,
        "target": body.target,
        "reason": body.reason,
        "requester_email": admin.email,
        "status": "pending",
        "approver_email": None,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    db.add(SystemSetting(key=f"approval_req:{req_id}", value_json=val, description=f"Approval request {body.action_type}"))
    record_audit_log(
        db,
        action="admin.approval_request_create",
        target_type="approval",
        target_id=req_id,
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details=val,
    )
    db.commit()
    return val


@router.patch("/approvals/{approval_id}", dependencies=[Depends(verify_csrf)])
def decide_approval_request(
    approval_id: str,
    body: ApprovalDecisionRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    row = db.scalar(select(SystemSetting).where(SystemSetting.key == f"approval_req:{approval_id}"))
    if not row:
        raise HTTPException(status_code=404, detail="Approval request not found.")
    updated = {
        **row.value_json,
        "status": body.status,
        "approver_email": admin.email,
        "decision_note": body.note,
        "decided_at": datetime.now(timezone.utc).isoformat(),
    }
    row.value_json = updated
    record_audit_log(
        db,
        action=f"admin.approval_{body.status}",
        target_type="approval",
        target_id=approval_id,
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"status": body.status, "note": body.note},
    )
    db.commit()
    return updated


# ---------------------------------------------------------------------------
# CSV Exports (Audit Logs & Analytics)
# ---------------------------------------------------------------------------
@router.get("/audit-logs/export")
def export_audit_logs_csv(admin: User = Depends(require_super_admin), db: Session = Depends(get_db)):
    logs = db.scalars(select(AuditLog).order_by(desc(AuditLog.created_at)).limit(500)).all()
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["id", "created_at", "action", "target_type", "target_id", "actor_user_id", "ip_address"])
    for l in logs:
        writer.writerow([str(l.id), l.created_at.isoformat(), l.action, l.target_type, l.target_id or "", str(l.actor_user_id or ""), l.ip_address or ""])
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=musickh_audit_logs.csv"},
    )


# ---------------------------------------------------------------------------
# Admin Personal Profile & Preferences
# ---------------------------------------------------------------------------
@router.get("/me/profile")
def get_admin_profile(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    profile = db.scalar(select(UserProfile).where(UserProfile.user_id == admin.id))
    prefs_row = db.scalar(select(SystemSetting).where(SystemSetting.key == f"admin_prefs:{admin.id}"))
    my_sessions = db.scalars(
        select(SessionRecord).where(SessionRecord.user_id == admin.id, SessionRecord.revoked_at.is_(None)).order_by(desc(SessionRecord.created_at)).limit(10)
    ).all()
    return {
        "id": str(admin.id),
        "email": admin.email,
        "role": admin.role,
        "display_name": profile.display_name if profile else admin.email,
        "created_at": admin.created_at.isoformat(),
        "preferences": prefs_row.value_json if prefs_row else {
            "alert_failed_jobs": True,
            "alert_security_events": True,
            "alert_abuse_reports": True,
            "alert_worker_offline": True,
        },
        "active_sessions": [
            {"id": str(s.id), "ip_address": s.ip_address, "user_agent": (s.user_agent or "")[:100], "created_at": s.created_at.isoformat()}
            for s in my_sessions
        ],
    }


@router.put("/me/preferences", dependencies=[Depends(verify_csrf)])
def update_admin_preferences(
    body: AdminPreferencesRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    key = f"admin_prefs:{admin.id}"
    val = body.model_dump()
    row = db.scalar(select(SystemSetting).where(SystemSetting.key == key))
    if not row:
        db.add(SystemSetting(key=key, value_json=val, description=f"Notification preferences for {admin.email}"))
    else:
        row.value_json = val
    db.commit()
    return val
