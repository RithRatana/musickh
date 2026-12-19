"""Full 12-Module Admin Console API with strict RBAC, CSRF, and Audit Logging."""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.api.v1.deps import require_admin, require_super_admin, verify_csrf
from app.core.config import get_settings
from app.core.security import hash_password
from app.db.session import get_db
from app.models.all_models import (
    AbuseReport,
    AuditLog,
    ConversionJob,
    Credit,
    CreditTransaction,
    GeneratedFile,
    GenerationJob,
    Payment,
    Plan,
    SeparationJob,
    SessionRecord,
    Song,
    Subscription,
    SystemSetting,
    UploadedFile,
    User,
    UserProfile,
    VoiceModel,
)
from app.schemas.common import (
    AdminCreateUserRequest,
    AdminCreateVoiceModelRequest,
    AdminUserUpdateRequest,
    SystemSettingUpdateRequest,
)
from app.services.ai_agent_access import is_sensitive_setting_key
from app.services.integrations_vault import resolve_integration_runtime
from app.services.audit import record_audit_log
from app.services.credits import debit_credits, refund_or_grant_credits
from app.services.gpu_manager import get_gpu_manager, resolve_gpu_runtime
from app.services.queue import JobQueueService

router = APIRouter(prefix="/admin", tags=["Admin"])


class AdminCreatePlanRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    slug: str = Field(min_length=2, max_length=80, pattern=r"^[a-z0-9-]+$")
    monthly_credits: int = Field(ge=0, le=1000000)
    price_usd: float = Field(ge=0.0, le=10000.0)
    max_concurrent_jobs: int = Field(default=2, ge=1, le=50)


class AdminToolConfigRequest(BaseModel):
    enabled: bool = True
    maintenance_message: Optional[str] = Field(default=None, max_length=255)


class AdminAbuseStatusRequest(BaseModel):
    status: str = Field(pattern="^(open|investigating|resolved|dismissed)$")


# ---------------------------------------------------------------------------
# 1. Overview Dashboard
# ---------------------------------------------------------------------------
@router.get("/overview")
def admin_overview(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    settings = get_settings()
    total_users = db.scalar(select(func.count(User.id)).where(User.deleted_at.is_(None))) or 0
    active_users = (
        db.scalar(select(func.count(User.id)).where(User.deleted_at.is_(None), User.is_active.is_(True))) or 0
    )
    total_songs = db.scalar(select(func.count(Song.id)).where(Song.deleted_at.is_(None))) or 0
    gen_count = db.scalar(select(func.count(GenerationJob.id))) or 0
    conv_count = db.scalar(select(func.count(ConversionJob.id))) or 0
    sep_count = db.scalar(select(func.count(SeparationJob.id))) or 0

    active_jobs = (
        (db.scalar(select(func.count(GenerationJob.id)).where(GenerationJob.status.in_(("queued", "processing")))) or 0)
        + (db.scalar(select(func.count(ConversionJob.id)).where(ConversionJob.status.in_(("queued", "processing")))) or 0)
        + (db.scalar(select(func.count(SeparationJob.id)).where(SeparationJob.status.in_(("queued", "processing")))) or 0)
    )
    failed_jobs = (
        (db.scalar(select(func.count(GenerationJob.id)).where(GenerationJob.status == "failed")) or 0)
        + (db.scalar(select(func.count(ConversionJob.id)).where(ConversionJob.status == "failed")) or 0)
        + (db.scalar(select(func.count(SeparationJob.id)).where(SeparationJob.status == "failed")) or 0)
    )
    open_abuse_reports = db.scalar(select(func.count(AbuseReport.id)).where(AbuseReport.status == "open")) or 0
    active_subscriptions = db.scalar(select(func.count(Subscription.id)).where(Subscription.status == "active")) or 0
    total_revenue_usd = float(
        db.scalar(
            select(func.coalesce(func.sum(Payment.amount_usd), 0)).where(
                Payment.status.in_(("succeeded", "paid", "completed"))
            )
        )
        or 0
    )
    credits_total_balance = int(db.scalar(select(func.coalesce(func.sum(Credit.balance), 0))) or 0)
    credits_lifetime_spent = int(db.scalar(select(func.coalesce(func.sum(Credit.lifetime_spent), 0))) or 0)

    now_utc = datetime.now(timezone.utc)
    cutoff_7d = now_utc - timedelta(days=7)
    cutoff_14d = now_utc - timedelta(days=14)

    new_users_7d = db.scalar(
        select(func.count(User.id)).where(User.deleted_at.is_(None), User.created_at >= cutoff_7d)
    ) or 0
    prev_users_7d = db.scalar(
        select(func.count(User.id)).where(
            User.deleted_at.is_(None), User.created_at >= cutoff_14d, User.created_at < cutoff_7d
        )
    ) or 0
    new_songs_7d = db.scalar(
        select(func.count(Song.id)).where(Song.deleted_at.is_(None), Song.created_at >= cutoff_7d)
    ) or 0
    prev_songs_7d = db.scalar(
        select(func.count(Song.id)).where(
            Song.deleted_at.is_(None), Song.created_at >= cutoff_14d, Song.created_at < cutoff_7d
        )
    ) or 0
    new_jobs_7d = (
        (db.scalar(select(func.count(GenerationJob.id)).where(GenerationJob.created_at >= cutoff_7d)) or 0)
        + (db.scalar(select(func.count(ConversionJob.id)).where(ConversionJob.created_at >= cutoff_7d)) or 0)
        + (db.scalar(select(func.count(SeparationJob.id)).where(SeparationJob.created_at >= cutoff_7d)) or 0)
    )
    prev_jobs_7d = (
        (db.scalar(select(func.count(GenerationJob.id)).where(GenerationJob.created_at >= cutoff_14d, GenerationJob.created_at < cutoff_7d)) or 0)
        + (db.scalar(select(func.count(ConversionJob.id)).where(ConversionJob.created_at >= cutoff_14d, ConversionJob.created_at < cutoff_7d)) or 0)
        + (db.scalar(select(func.count(SeparationJob.id)).where(SeparationJob.created_at >= cutoff_14d, SeparationJob.created_at < cutoff_7d)) or 0)
    )

    up_bytes = db.scalar(select(func.coalesce(func.sum(UploadedFile.size_bytes), 0)).where(UploadedFile.deleted_at.is_(None))) or 0
    gen_bytes = db.scalar(select(func.coalesce(func.sum(GeneratedFile.size_bytes), 0)).where(GeneratedFile.deleted_at.is_(None))) or 0

    gpu_rt = resolve_gpu_runtime(settings, db=db)
    r2_rt = resolve_integration_runtime(db, "cloudflare_r2")
    gpu_status = get_gpu_manager(settings, db=db).health_check(lightweight=True)
    redis_ok = JobQueueService().is_healthy()
    is_mock_mode = not (gpu_rt["use_remote"] and gpu_rt["worker_url"])
    effective_exec_mode = "remote_gpu" if not is_mock_mode else settings.ai_execution_mode
    effective_storage = "r2" if (r2_rt["source"] == "dashboard" and r2_rt["configured"]) else settings.STORAGE_BACKEND
    return {
        "total_users": total_users,
        "active_users": active_users,
        "total_songs": total_songs,
        "total_jobs": gen_count + conv_count + sep_count,
        "active_jobs": active_jobs,
        "failed_jobs": failed_jobs,
        "open_abuse_reports": open_abuse_reports,
        "active_subscriptions": active_subscriptions,
        "total_revenue_usd": round(total_revenue_usd, 2),
        "credits_total_balance": credits_total_balance,
        "credits_lifetime_spent": credits_lifetime_spent,
        "growth_7d": {
            "users": {"current": new_users_7d, "previous": prev_users_7d},
            "songs": {"current": new_songs_7d, "previous": prev_songs_7d},
            "jobs": {"current": new_jobs_7d, "previous": prev_jobs_7d},
        },
        "storage_total_bytes": int(up_bytes) + int(gen_bytes),
        "jobs_breakdown": {"music": gen_count, "rvc": conv_count, "separation": sep_count},
        "infrastructure": {
            "environment": settings.APP_ENV,
            "ai_execution_mode": effective_exec_mode,
            "is_mock_mode": is_mock_mode,
            "storage_backend": effective_storage,
            "redis_online": redis_ok,
            "gpu_worker": {
                "provider": gpu_status.provider,
                "online": False if (settings.is_production and is_mock_mode) else gpu_status.online,
                "is_mock": is_mock_mode,
                "active_jobs": gpu_status.active_jobs,
                "max_concurrent_jobs": gpu_status.max_concurrent_jobs,
                "daily_spend_usd": gpu_status.daily_spend_usd,
                "daily_spend_limit_usd": gpu_status.daily_spend_limit_usd,
            },
        },
    }


@router.get("/overview/trends")
def admin_overview_trends(
    days: int = Query(default=30, ge=7, le=90),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Return real UTC daily account, song, and AI job creation counts for the Admin overview."""
    today = datetime.now(timezone.utc).date()
    first_day = today - timedelta(days=days - 1)
    start_at = datetime.combine(first_day, datetime.min.time(), tzinfo=timezone.utc)

    def _daily_counts(model_cls, *conditions):
        day_expr = func.date(model_cls.created_at)
        rows = db.execute(
            select(day_expr, func.count(model_cls.id))
            .where(model_cls.created_at >= start_at, *conditions)
            .group_by(day_expr)
        ).all()
        return {day.isoformat() if hasattr(day, "isoformat") else str(day): int(count) for day, count in rows}

    users = _daily_counts(User, User.deleted_at.is_(None), User.role == "user")
    songs = _daily_counts(Song, Song.deleted_at.is_(None))
    jobs = {}
    for model_cls in (GenerationJob, ConversionJob, SeparationJob):
        for day, count in _daily_counts(model_cls).items():
            jobs[day] = jobs.get(day, 0) + count

    items = []
    for offset in range(days):
        day = (first_day + timedelta(days=offset)).isoformat()
        items.append({"date": day, "users": users.get(day, 0), "songs": songs.get(day, 0), "jobs": jobs.get(day, 0)})

    return {
        "days": days,
        "timezone": "UTC",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "items": items,
        "totals": {
            "users": sum(users.values()),
            "songs": sum(songs.values()),
            "jobs": sum(jobs.values()),
        },
    }


# ---------------------------------------------------------------------------
# 2. User Management (search, filter, pagination, CRUD, session revoke)
# ---------------------------------------------------------------------------
@router.get("/users")
def list_users(
    q: Optional[str] = Query(default=None),
    role: Optional[str] = Query(default=None),
    is_active: Optional[bool] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    stmt = select(User).where(User.deleted_at.is_(None))
    if role in ("user", "admin"):
        stmt = stmt.where(User.role == role)
    if is_active is not None:
        stmt = stmt.where(User.is_active.is_(is_active))
    if q and q.strip():
        pattern = f"%{q.strip().lower()}%"
        stmt = stmt.where(func.lower(User.email).like(pattern))

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    users = db.scalars(stmt.order_by(desc(User.created_at)).offset((page - 1) * page_size).limit(page_size)).all()

    items = []
    for u in users:
        profile = db.scalar(select(UserProfile).where(UserProfile.user_id == u.id))
        credit = db.scalar(select(Credit).where(Credit.user_id == u.id))
        items.append(
            {
                "id": str(u.id),
                "email": u.email,
                "display_name": profile.display_name if profile else u.email,
                "role": u.role,
                "is_active": u.is_active,
                "is_verified": u.is_verified,
                "credits_balance": credit.balance if credit else 0,
                "created_at": u.created_at.isoformat(),
            }
        )
    return {"items": items, "total": total, "page": page, "page_size": page_size}


@router.post("/users", status_code=status.HTTP_201_CREATED, dependencies=[Depends(verify_csrf)])
def create_staff_user(
    body: AdminCreateUserRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    email = body.email.lower().strip()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already exists.")

    user = User(
        email=email,
        password_hash=hash_password(body.password),
        role=body.role,
        is_active=True,
        is_verified=True,
    )
    db.add(user)
    db.flush()
    db.add(
        UserProfile(
            user_id=user.id,
            display_name=body.display_name.strip(),
            preferred_language="km",
            preferred_theme="light",
        )
    )
    db.add(
        Credit(
            user_id=user.id,
            balance=body.initial_credits,
            lifetime_earned=body.initial_credits,
            lifetime_spent=0,
        )
    )
    if body.initial_credits > 0:
        db.add(
            CreditTransaction(
                user_id=user.id,
                amount=body.initial_credits,
                balance_after=body.initial_credits,
                tx_type="admin_adjust",
                description="Initial studio credits",
            )
        )
    record_audit_log(
        db,
        action="admin.user_create",
        target_type="user",
        target_id=str(user.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"email": email, "role": body.role},
    )
    db.commit()
    return {"id": str(user.id), "email": email, "role": body.role}


@router.patch("/users/{user_id}", dependencies=[Depends(verify_csrf)])
def update_user(
    user_id: uuid.UUID,
    body: AdminUserUpdateRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    target = db.scalar(select(User).where(User.id == user_id, User.deleted_at.is_(None)))
    if not target:
        raise HTTPException(status_code=404, detail="User not found.")
    if target.id == admin.id and body.is_active is False:
        raise HTTPException(status_code=400, detail="Cannot suspend your own administrator account.")
    if body.role is not None:
        target.role = body.role
    if body.is_active is not None:
        target.is_active = body.is_active
    if body.credit_delta is not None and body.credit_delta != 0:
        if body.credit_delta > 0:
            refund_or_grant_credits(db, target.id, body.credit_delta, "admin_adjust", body.reason or "Admin grant")
        else:
            debit_credits(db, target.id, abs(body.credit_delta), "admin_adjust", body.reason or "Admin deduction")

    record_audit_log(
        db,
        action="admin.user_update",
        target_type="user",
        target_id=str(target.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details=body.model_dump(exclude_none=True),
    )
    db.commit()
    return {"message": "User updated."}


@router.post("/users/{user_id}/revoke-sessions", dependencies=[Depends(verify_csrf)])
def revoke_user_sessions(
    user_id: uuid.UUID,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    target = db.scalar(select(User).where(User.id == user_id, User.deleted_at.is_(None)))
    if not target:
        raise HTTPException(status_code=404, detail="User not found.")
    now = datetime.now(timezone.utc)
    sessions = db.scalars(
        select(SessionRecord).where(SessionRecord.user_id == target.id, SessionRecord.revoked_at.is_(None))
    ).all()
    for s in sessions:
        s.revoked_at = now
    record_audit_log(
        db,
        action="admin.user_revoke_sessions",
        target_type="user",
        target_id=str(target.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"revoked_count": len(sessions)},
    )
    db.commit()
    return {"message": "User sessions revoked.", "revoked_count": len(sessions)}


# ---------------------------------------------------------------------------
# 3. Subscription & Plans
# ---------------------------------------------------------------------------
@router.get("/plans")
def admin_list_plans(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    plans = db.scalars(select(Plan).order_by(Plan.price_usd)).all()
    subs = db.scalars(select(Subscription).order_by(desc(Subscription.created_at)).limit(50)).all()
    plan_map = {p.id: p.name for p in plans}
    user_ids = {s.user_id for s in subs}
    users_map = {
        u.id: u.email
        for u in (db.scalars(select(User).where(User.id.in_(user_ids))).all() if user_ids else [])
    }
    return {
        "plans": [
            {
                "id": str(p.id),
                "name": p.name,
                "slug": p.slug,
                "monthly_credits": p.monthly_credits,
                "price_usd": float(p.price_usd),
                "max_concurrent_jobs": p.max_concurrent_jobs,
                "is_active": p.is_active,
            }
            for p in plans
        ],
        "subscriptions": [
            {
                "id": str(s.id),
                "user_email": users_map.get(s.user_id, str(s.user_id)),
                "plan_name": plan_map.get(s.plan_id, str(s.plan_id)),
                "status": s.status,
                "current_period_start": s.current_period_start.isoformat(),
                "current_period_end": s.current_period_end.isoformat() if s.current_period_end else None,
            }
            for s in subs
        ],
    }


@router.post("/plans", status_code=status.HTTP_201_CREATED, dependencies=[Depends(verify_csrf)])
def admin_create_plan(
    body: AdminCreatePlanRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if db.scalar(select(Plan).where((Plan.slug == body.slug) | (Plan.name == body.name))):
        raise HTTPException(status_code=409, detail="Plan name or slug already exists.")
    plan = Plan(
        name=body.name.strip(),
        slug=body.slug.strip(),
        monthly_credits=body.monthly_credits,
        price_usd=body.price_usd,
        max_concurrent_jobs=body.max_concurrent_jobs,
        is_active=True,
    )
    db.add(plan)
    db.flush()
    record_audit_log(
        db,
        action="admin.plan_create",
        target_type="plan",
        target_id=str(plan.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details=body.model_dump(),
    )
    db.commit()
    return {"id": str(plan.id), "name": plan.name, "slug": plan.slug}


@router.patch("/plans/{plan_id}/toggle", dependencies=[Depends(verify_csrf)])
def admin_toggle_plan(
    plan_id: uuid.UUID,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    plan = db.get(Plan, plan_id)
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found.")
    plan.is_active = not plan.is_active
    record_audit_log(
        db,
        action="admin.plan_toggle",
        target_type="plan",
        target_id=str(plan.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"is_active": plan.is_active},
    )
    db.commit()
    return {"id": str(plan.id), "is_active": plan.is_active}


# ---------------------------------------------------------------------------
# 4. Payments & Transactions (Honest configured-provider reporting)
# ---------------------------------------------------------------------------
@router.get("/payments")
def admin_list_payments(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    stmt = select(Payment)
    if status_filter:
        stmt = stmt.where(Payment.status == status_filter)
    total_payments = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    payments = db.scalars(stmt.order_by(desc(Payment.created_at)).offset((page - 1) * page_size).limit(page_size)).all()

    txs = db.scalars(select(CreditTransaction).order_by(desc(CreditTransaction.created_at)).limit(40)).all()
    user_ids = {p.user_id for p in payments} | {t.user_id for t in txs}
    users_map = {
        u.id: u.email
        for u in (db.scalars(select(User).where(User.id.in_(user_ids))).all() if user_ids else [])
    }

    return {
        "configured_payment_providers": [],
        "manual_billing_enabled": True,
        "payments": [
            {
                "id": str(p.id),
                "user_email": users_map.get(p.user_id, str(p.user_id)),
                "amount_usd": float(p.amount_usd),
                "currency": p.currency,
                "provider": p.provider,
                "provider_ref": p.provider_ref,
                "status": p.status,
                "created_at": p.created_at.isoformat(),
            }
            for p in payments
        ],
        "total_payments": total_payments,
        "credit_transactions": [
            {
                "id": str(t.id),
                "user_email": users_map.get(t.user_id, str(t.user_id)),
                "amount": t.amount,
                "balance_after": t.balance_after,
                "tx_type": t.tx_type,
                "description": t.description,
                "created_at": t.created_at.isoformat(),
            }
            for t in txs
        ],
    }


# ---------------------------------------------------------------------------
# 5. AI Model Management
# ---------------------------------------------------------------------------
def _voice_availability_status(vm: VoiceModel) -> str:
    if vm.is_active:
        return "active"
    raw = str((vm.capabilities_json or {}).get("availability_status") or "").strip().lower()
    if raw == "maintenance":
        return "maintenance"
    return "disabled"


@router.get("/voice-models")
def admin_list_voice_models(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    settings = get_settings()
    gpu_rt = resolve_gpu_runtime(settings, db=db)
    worker_url = gpu_rt["worker_url"]
    rows = db.scalars(select(VoiceModel).order_by(desc(VoiceModel.created_at))).all()
    is_mock = not (gpu_rt["use_remote"] and worker_url)
    gpu_ready = not is_mock
    effective_provider = gpu_rt["provider"] if gpu_ready else settings.GPU_PROVIDER
    return {
        "ai_execution_mode": "remote_gpu" if gpu_ready else settings.ai_execution_mode,
        "ai_engines": [
            {
                "id": "ace-step",
                "name": "ACE-Step Music Generator",
                "provider": effective_provider,
                "status": "connected" if gpu_ready else ("mock_dev" if not settings.is_production else "unavailable"),
                "worker_configured": bool(worker_url and "localhost" not in worker_url and "127.0.0.1" not in worker_url),
            },
            {
                "id": "demucs-uvr",
                "name": "Demucs (htdemucs) / UVR Separator",
                "provider": effective_provider,
                "status": "connected" if gpu_ready else ("mock_dev" if not settings.is_production else "unavailable"),
                "worker_configured": bool(worker_url and "localhost" not in worker_url and "127.0.0.1" not in worker_url),
            },
            {
                "id": "rvc-v2",
                "name": "RVC v2 / SoulX-Singer-SVC Voice Conversion",
                "provider": effective_provider,
                "status": "connected" if gpu_ready else ("mock_dev" if not settings.is_production else "unavailable"),
                "worker_configured": bool(worker_url and "localhost" not in worker_url and "127.0.0.1" not in worker_url),
            },
        ],
        "items": [
            {
                "id": str(m.id),
                "name": m.name,
                "slug": m.slug,
                "language": m.language,
                "license_type": m.license_type,
                "model_path": m.model_path,
                "is_active": m.is_active,
                "availability_status": _voice_availability_status(m),
            }
            for m in rows
        ],
    }


@router.post("/voice-models", status_code=status.HTTP_201_CREATED, dependencies=[Depends(verify_csrf)])
def admin_create_voice_model(
    body: AdminCreateVoiceModelRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if db.scalar(select(VoiceModel).where(VoiceModel.slug == body.slug)):
        raise HTTPException(status_code=409, detail="Voice model slug already exists.")
    vm = VoiceModel(**body.model_dump(), is_active=True)
    db.add(vm)
    db.flush()
    record_audit_log(
        db,
        action="admin.voice_model_create",
        target_type="voice_model",
        target_id=str(vm.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"name": vm.name, "slug": vm.slug},
    )
    db.commit()
    return {"id": str(vm.id), "name": vm.name}


@router.patch("/voice-models/{model_id}/toggle", dependencies=[Depends(verify_csrf)])
def admin_toggle_voice_model(
    model_id: uuid.UUID,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    vm = db.get(VoiceModel, model_id)
    if not vm:
        raise HTTPException(status_code=404, detail="Voice model not found.")
    vm.is_active = not vm.is_active
    new_status = "active" if vm.is_active else "disabled"
    vm.capabilities_json = {**(vm.capabilities_json or {}), "availability_status": new_status}
    record_audit_log(
        db,
        action="admin.voice_model_toggle",
        target_type="voice_model",
        target_id=str(vm.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"is_active": vm.is_active, "availability_status": new_status},
    )
    db.commit()
    return {"id": str(vm.id), "is_active": vm.is_active, "availability_status": new_status}


@router.patch("/voice-models/{model_id}/status", dependencies=[Depends(verify_csrf)])
def admin_set_voice_model_status(
    model_id: uuid.UUID,
    body: dict,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    new_status = str(body.get("status") or "").strip().lower()
    if new_status not in ("active", "disabled", "maintenance"):
        raise HTTPException(status_code=400, detail="Status must be 'active', 'disabled', or 'maintenance'.")
    vm = db.get(VoiceModel, model_id)
    if not vm:
        raise HTTPException(status_code=404, detail="Voice model not found.")
    vm.is_active = new_status == "active"
    vm.capabilities_json = {**(vm.capabilities_json or {}), "availability_status": new_status}
    record_audit_log(
        db,
        action="admin.voice_model_status_update",
        target_type="voice_model",
        target_id=str(vm.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"is_active": vm.is_active, "availability_status": new_status},
    )
    db.commit()
    return {"id": str(vm.id), "is_active": vm.is_active, "availability_status": new_status}


# ---------------------------------------------------------------------------
# 6. Job & Queue Management (filter, pagination, admin cancel + refund)
# ---------------------------------------------------------------------------
@router.get("/jobs")
def list_all_jobs(
    job_type: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    items: List[Dict[str, Any]] = []
    if job_type in (None, "", "music"):
        stmt = select(GenerationJob)
        if status_filter:
            stmt = stmt.where(GenerationJob.status == status_filter)
        for j in db.scalars(stmt.order_by(desc(GenerationJob.created_at)).limit(100)).all():
            items.append(
                {
                    "id": str(j.id),
                    "job_type": "music",
                    "title": (j.settings_json or {}).get("title") or j.prompt[:60],
                    "user_id": str(j.user_id),
                    "status": j.status,
                    "progress": j.progress,
                    "error_message": j.error_message,
                    "created_at": j.created_at.isoformat(),
                }
            )
    if job_type in (None, "", "rvc"):
        stmt = select(ConversionJob)
        if status_filter:
            stmt = stmt.where(ConversionJob.status == status_filter)
        for j in db.scalars(stmt.order_by(desc(ConversionJob.created_at)).limit(100)).all():
            items.append(
                {
                    "id": str(j.id),
                    "job_type": "rvc",
                    "title": f"RVC ({j.f0_method}, pitch {j.pitch_shift:+d})",
                    "user_id": str(j.user_id),
                    "status": j.status,
                    "progress": j.progress,
                    "error_message": j.error_message,
                    "created_at": j.created_at.isoformat(),
                }
            )
    if job_type in (None, "", "separation"):
        stmt = select(SeparationJob)
        if status_filter:
            stmt = stmt.where(SeparationJob.status == status_filter)
        for j in db.scalars(stmt.order_by(desc(SeparationJob.created_at)).limit(100)).all():
            items.append(
                {
                    "id": str(j.id),
                    "job_type": "separation",
                    "title": f"Separation ({j.engine_name} • {j.stems_mode})",
                    "user_id": str(j.user_id),
                    "status": j.status,
                    "progress": j.progress,
                    "error_message": j.error_message,
                    "created_at": j.created_at.isoformat(),
                }
            )
    items.sort(key=lambda x: x["created_at"], reverse=True)
    total = len(items)
    start = (page - 1) * page_size
    return {"items": items[start : start + page_size], "total": total, "page": page, "page_size": page_size}


@router.post("/jobs/{job_type}/{job_id}/cancel", dependencies=[Depends(verify_csrf)])
def admin_cancel_job(
    job_type: str,
    job_id: uuid.UUID,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    model_map = {"music": GenerationJob, "rvc": ConversionJob, "separation": SeparationJob}
    model = model_map.get(job_type)
    if not model:
        raise HTTPException(status_code=400, detail="Invalid job type.")
    job = db.get(model, job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")
    if job.status in ("completed", "failed", "cancelled"):
        return {"message": f"Job already in terminal state: {job.status}"}

    JobQueueService().cancel_job(job_type, str(job.id))
    job.status = "cancelled"
    job.completed_at = datetime.now(timezone.utc)
    refund_or_grant_credits(db, job.user_id, job.credits_cost, "job_refund", f"Admin cancelled {job_type} job", str(job.id))
    record_audit_log(
        db,
        action="admin.job_cancel",
        target_type=f"{job_type}_job",
        target_id=str(job.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"refunded_credits": job.credits_cost},
    )
    db.commit()
    return {"message": "Job cancelled and user credits refunded."}


# ---------------------------------------------------------------------------
# 7. Tools Management (All 10 Official Dashboard Tools)
# ---------------------------------------------------------------------------
OFFICIAL_10_TOOLS = [
    ("ai-music-generator", "AI Music Generator", "/create", "gpu_ace_step"),
    ("song-voice-converter", "Song Voice Converter", "/dashboard/song-conversion", "gpu_rvc_demucs"),
    ("voice-studio", "Voice Studio", "/dashboard/voice-studio", "postgres_models"),
    ("vocal-separator", "Vocal Separator", "/separation", "gpu_demucs"),
    ("audio-enhancer", "Audio Enhancer", "/dashboard/audio-enhancement", "ffmpeg_dsp"),
    ("audio-editor", "Audio Editor", "/dashboard/music-editor", "ffmpeg_dsp"),
    ("lyrics-studio", "Lyrics Studio", "/dashboard/lyrics-studio", "client_editor"),
    ("cover-art-studio", "Cover Art Studio", "/dashboard/cover-art-studio", "storage_canvas"),
    ("batch-studio", "Batch Studio", "/batch", "gpu_ace_step"),
    ("my-music-library", "My Music Library", "/library", "postgres_storage"),
]


@router.get("/tools")
def admin_list_tools(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    settings = get_settings()
    gpu_rt = resolve_gpu_runtime(settings, db=db)
    gpu_live = bool(gpu_rt["use_remote"] and gpu_rt["worker_url"])

    music_jobs = db.scalar(select(func.count(GenerationJob.id))) or 0
    batch_jobs = db.scalar(select(func.count(GenerationJob.id)).where(GenerationJob.batch_id.is_not(None))) or 0
    rvc_jobs = db.scalar(select(func.count(ConversionJob.id))) or 0
    sep_jobs = db.scalar(select(func.count(SeparationJob.id))) or 0
    voice_models_count = db.scalar(select(func.count(VoiceModel.id)).where(VoiceModel.is_active.is_(True))) or 0
    enh_songs = db.scalar(select(func.count(Song.id)).where(Song.source_type == "audio_enhanced", Song.deleted_at.is_(None))) or 0
    edit_songs = db.scalar(select(func.count(Song.id)).where(Song.source_type.in_(("audio_edited", "audio_effects")), Song.deleted_at.is_(None))) or 0
    cover_songs = db.scalar(select(func.count(Song.id)).where(Song.cover_file_id.is_not(None), Song.deleted_at.is_(None))) or 0
    total_songs = db.scalar(select(func.count(Song.id)).where(Song.deleted_at.is_(None))) or 0

    usage_map = {
        "ai-music-generator": music_jobs,
        "song-voice-converter": rvc_jobs,
        "voice-studio": voice_models_count,
        "vocal-separator": sep_jobs,
        "audio-enhancer": enh_songs,
        "audio-editor": edit_songs,
        "lyrics-studio": 0,
        "cover-art-studio": cover_songs,
        "batch-studio": batch_jobs,
        "my-music-library": total_songs,
    }

    overrides = {
        s.key: s.value_json
        for s in db.scalars(select(SystemSetting).where(SystemSetting.key.like("tool_config:%"))).all()
    }

    items = []
    for slug, name, route, engine_kind in OFFICIAL_10_TOOLS:
        cfg = overrides.get(f"tool_config:{slug}", {})
        enabled = bool(cfg.get("enabled", True))
        if engine_kind.startswith("gpu_"):
            provider_status = "gpu_connected" if gpu_live else ("mock_dev" if not settings.is_production else "gpu_unavailable")
        else:
            provider_status = "live"
        items.append(
            {
                "slug": slug,
                "name": name,
                "route": route,
                "engine_kind": engine_kind,
                "provider_status": provider_status,
                "enabled": enabled,
                "maintenance_message": cfg.get("maintenance_message"),
                "usage_count": usage_map.get(slug, 0),
            }
        )
    return {"items": items}


@router.put("/tools/{tool_slug}", dependencies=[Depends(verify_csrf)])
def admin_update_tool(
    tool_slug: str,
    body: AdminToolConfigRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    valid_slugs = {t[0] for t in OFFICIAL_10_TOOLS}
    if tool_slug not in valid_slugs:
        raise HTTPException(status_code=404, detail="Unknown official dashboard tool.")

    key = f"tool_config:{tool_slug}"
    setting = db.scalar(select(SystemSetting).where(SystemSetting.key == key))
    val = {"enabled": body.enabled, "maintenance_message": body.maintenance_message}
    if not setting:
        setting = SystemSetting(key=key, value_json=val, description=f"Admin toggle for {tool_slug}")
        db.add(setting)
    else:
        setting.value_json = val

    # Keep Studio runtime-config (Control Plane) in sync so Studio reflects toggles immediately
    slug_to_cp_key = {
        "ai-music-generator": "ai_music_generator",
        "song-voice-converter": "voice_conversion",
        "voice-studio": "voice_cloning",
        "vocal-separator": "vocal_separation",
        "audio-enhancer": "audio_enhancer",
        "audio-editor": "audio_trimmer",
        "lyrics-studio": "lyrics_generator",
        "cover-art-studio": "music_cover_generator",
    }
    cp_tool_key = slug_to_cp_key.get(tool_slug)
    if cp_tool_key:
        from app.services.control_plane import CURRENT_CONFIG_KEY, get_control_plane_state
        state = get_control_plane_state(db)
        cp_cfg = state["config"]
        tools_map = cp_cfg.setdefault("tools", {})
        entry = tools_map.get(cp_tool_key, {})
        entry["enabled"] = bool(body.enabled)
        entry["maintenance"] = not bool(body.enabled)
        entry["availability"] = "enabled" if body.enabled else "disabled"
        tools_map[cp_tool_key] = entry
        cp_row = db.scalar(select(SystemSetting).where(SystemSetting.key == CURRENT_CONFIG_KEY))
        next_payload = {
            "version": int(state.get("version", 1)) + 1,
            "updated_at": datetime.now(timezone.utc).isoformat(),
            "updated_by": admin.email,
            "reason": f"Tool toggle: {tool_slug}",
            "config": cp_cfg,
        }
        if cp_row:
            cp_row.value_json = next_payload
        else:
            db.add(SystemSetting(key=CURRENT_CONFIG_KEY, value_json=next_payload, description="Studio Control Plane Config"))

    record_audit_log(
        db,
        action="admin.tool_config_update",
        target_type="tool",
        target_id=tool_slug,
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details=val,
    )
    db.commit()
    return {"slug": tool_slug, **val}


# ---------------------------------------------------------------------------
# 8. Storage & Media Management (Metadata only — never exposes private files)
# ---------------------------------------------------------------------------
@router.get("/storage")
def admin_list_storage(
    kind: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    up_count = db.scalar(select(func.count(UploadedFile.id)).where(UploadedFile.deleted_at.is_(None))) or 0
    gen_count = db.scalar(select(func.count(GeneratedFile.id)).where(GeneratedFile.deleted_at.is_(None))) or 0
    up_bytes = db.scalar(select(func.coalesce(func.sum(UploadedFile.size_bytes), 0)).where(UploadedFile.deleted_at.is_(None))) or 0
    gen_bytes = db.scalar(select(func.coalesce(func.sum(GeneratedFile.size_bytes), 0)).where(GeneratedFile.deleted_at.is_(None))) or 0

    items: List[Dict[str, Any]] = []
    if kind in (None, "", "uploaded"):
        for f in db.scalars(
            select(UploadedFile).where(UploadedFile.deleted_at.is_(None)).order_by(desc(UploadedFile.created_at)).limit(100)
        ).all():
            items.append(
                {
                    "id": str(f.id),
                    "asset_type": "uploaded",
                    "filename": f.original_filename,
                    "mime_type": f.mime_type,
                    "size_bytes": f.size_bytes,
                    "role": f.kind,
                    "created_at": f.created_at.isoformat(),
                }
            )
    if kind in (None, "", "generated"):
        for f in db.scalars(
            select(GeneratedFile).where(GeneratedFile.deleted_at.is_(None)).order_by(desc(GeneratedFile.created_at)).limit(100)
        ).all():
            items.append(
                {
                    "id": str(f.id),
                    "asset_type": "generated",
                    "filename": f.filename,
                    "mime_type": f.mime_type,
                    "size_bytes": f.size_bytes,
                    "role": f.file_role,
                    "created_at": f.created_at.isoformat(),
                }
            )
    items.sort(key=lambda x: x["created_at"], reverse=True)
    total = len(items)
    start = (page - 1) * page_size
    r2_rt = resolve_integration_runtime(db, "cloudflare_r2")
    r2_active = bool((r2_rt["source"] == "dashboard" and r2_rt["configured"]) or settings.STORAGE_BACKEND == "r2")
    bucket_name = (r2_rt["values"].get("bucket_name") or settings.R2_BUCKET_NAME) if r2_active else "local_storage"
    return {
        "storage_backend": "r2" if r2_active else settings.STORAGE_BACKEND,
        "bucket_name": bucket_name,
        "uploaded_count": up_count,
        "generated_count": gen_count,
        "total_bytes": int(up_bytes) + int(gen_bytes),
        "items": items[start : start + page_size],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.delete("/storage/{asset_type}/{asset_id}", dependencies=[Depends(verify_csrf)])
def admin_delete_storage_asset(
    asset_type: str,
    asset_id: uuid.UUID,
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    model = UploadedFile if asset_type == "uploaded" else GeneratedFile if asset_type == "generated" else None
    if not model:
        raise HTTPException(status_code=400, detail="asset_type must be 'uploaded' or 'generated'.")
    asset = db.scalar(select(model).where(model.id == asset_id, model.deleted_at.is_(None)))
    if not asset:
        raise HTTPException(status_code=404, detail="Storage asset not found.")
    asset.deleted_at = datetime.now(timezone.utc)
    record_audit_log(
        db,
        action="admin.storage_soft_delete",
        target_type=f"{asset_type}_file",
        target_id=str(asset.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"size_bytes": asset.size_bytes},
    )
    db.commit()
    return {"message": "Storage asset marked deleted."}


# ---------------------------------------------------------------------------
# 9. Analytics & Reports
# ---------------------------------------------------------------------------
@router.get("/analytics")
def admin_analytics(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    def _status_counts(model_cls) -> Dict[str, int]:
        rows = db.execute(select(model_cls.status, func.count(model_cls.id)).group_by(model_cls.status)).all()
        return {str(st): int(cnt) for st, cnt in rows}

    songs_by_source = {
        str(src): int(cnt)
        for src, cnt in db.execute(
            select(Song.source_type, func.count(Song.id))
            .where(Song.deleted_at.is_(None))
            .group_by(Song.source_type)
        ).all()
    }
    credits_earned = db.scalar(select(func.coalesce(func.sum(Credit.lifetime_earned), 0))) or 0
    credits_spent = db.scalar(select(func.coalesce(func.sum(Credit.lifetime_spent), 0))) or 0
    return {
        "jobs_by_status": {
            "music": _status_counts(GenerationJob),
            "rvc": _status_counts(ConversionJob),
            "separation": _status_counts(SeparationJob),
        },
        "songs_by_source": songs_by_source,
        "credits_summary": {
            "lifetime_earned": int(credits_earned),
            "lifetime_spent": int(credits_spent),
        },
    }


# ---------------------------------------------------------------------------
# 10. Security & Audit Logs
# ---------------------------------------------------------------------------
@router.get("/audit-logs")
def list_audit_logs(
    action: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    stmt = select(AuditLog)
    if action and action.strip():
        stmt = stmt.where(func.lower(AuditLog.action).like(f"%{action.strip().lower()}%"))
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    logs = db.scalars(stmt.order_by(desc(AuditLog.created_at)).offset((page - 1) * page_size).limit(page_size)).all()
    active_sessions = (
        db.scalar(select(func.count(SessionRecord.id)).where(SessionRecord.revoked_at.is_(None))) or 0
    )
    return {
        "security_posture": {
            "active_sessions": active_sessions,
            "cookie_secure": settings.COOKIE_SECURE,
            "cookie_samesite": settings.COOKIE_SAMESITE,
            "admin_cookie_host_only": True,
            "production_mock_guard": True,
        },
        "items": [
            {
                "id": str(l.id),
                "actor_user_id": str(l.actor_user_id) if l.actor_user_id else None,
                "action": l.action,
                "target_type": l.target_type,
                "target_id": l.target_id,
                "ip_address": l.ip_address,
                "details_json": l.details_json,
                "created_at": l.created_at.isoformat(),
            }
            for l in logs
        ],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


# ---------------------------------------------------------------------------
# 11. System Settings & Integrations (Zero secret values exposed)
# ---------------------------------------------------------------------------
@router.get("/settings")
def list_settings(admin: User = Depends(require_super_admin), db: Session = Depends(get_db)):
    settings = get_settings()
    worker_url = settings.effective_gpu_worker_url
    rows = [
        s
        for s in db.scalars(select(SystemSetting).order_by(SystemSetting.key)).all()
        if not is_sensitive_setting_key(s.key)
    ]
    r2_rt = resolve_integration_runtime(db, "cloudflare_r2")
    google_rt = resolve_integration_runtime(db, "google_oauth")
    runpod_rt = resolve_integration_runtime(db, "runpod_gpu")
    pay_rt = resolve_integration_runtime(db, "payment_gateway")
    return {
        "integrations": [
            {"name": "PostgreSQL / Neon", "configured": bool(settings.PYTHON_DATABASE_URL), "mode": "production" if "neon" in settings.PYTHON_DATABASE_URL.lower() else "local_or_custom"},
            {"name": "Cloudflare R2 Storage", "configured": bool(r2_rt["configured"]), "mode": "r2" if r2_rt["configured"] else settings.STORAGE_BACKEND},
            {"name": "RunPod GPU Worker", "configured": bool(runpod_rt["configured"] or (settings.RUNPOD_API_KEY and worker_url and "localhost" not in worker_url and "127.0.0.1" not in worker_url)), "mode": runpod_rt["source"] if runpod_rt["configured"] else settings.ai_execution_mode},
            {"name": "Redis Queue", "configured": bool(settings.REDIS_URL), "mode": "redis"},
            {"name": "Google OAuth", "configured": bool(google_rt["configured"]), "mode": google_rt["source"]},
            {"name": "Payment Gateway", "configured": bool(pay_rt["configured"]), "mode": pay_rt["values"].get("gateway", "none_configured") if pay_rt["configured"] else "none_configured"},
            {"name": "Lyrics LLM Provider", "configured": False, "mode": "not_configured"},
            {"name": "Cover Art Image Model", "configured": False, "mode": "not_configured"},
        ],
        "items": [
            {
                "key": s.key,
                "value_json": s.value_json,
                "description": s.description,
                "updated_at": s.updated_at.isoformat(),
            }
            for s in rows
        ],
    }


@router.put("/settings/{key}", dependencies=[Depends(verify_csrf)])
def update_setting(
    key: str,
    body: SystemSettingUpdateRequest,
    request: Request,
    admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    if is_sensitive_setting_key(key):
        raise HTTPException(status_code=403, detail="This setting is managed by a dedicated secure endpoint.")
    setting = db.scalar(select(SystemSetting).where(SystemSetting.key == key))
    if not setting:
        setting = SystemSetting(key=key, value_json=body.value_json, description=body.description)
        db.add(setting)
    else:
        setting.value_json = body.value_json
        if body.description is not None:
            setting.description = body.description

    record_audit_log(
        db,
        action="admin.setting_update",
        target_type="system_setting",
        target_id=key,
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details=body.value_json,
    )
    db.commit()
    return {"message": "Setting updated."}


# ---------------------------------------------------------------------------
# 12. Support & Abuse Reports
# ---------------------------------------------------------------------------
@router.get("/support-reports")
def admin_list_support_and_abuse(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    stmt = select(AbuseReport)
    if status_filter:
        stmt = stmt.where(AbuseReport.status == status_filter)
    reports = db.scalars(stmt.order_by(desc(AbuseReport.created_at)).limit(50)).all()

    support_logs = db.scalars(
        select(AuditLog)
        .where(AuditLog.action == "support.contact_submit")
        .order_by(desc(AuditLog.created_at))
        .limit(50)
    ).all()

    return {
        "abuse_reports": [
            {
                "id": str(r.id),
                "reporter_user_id": str(r.reporter_user_id),
                "target_job_id": str(r.target_job_id) if r.target_job_id else None,
                "target_voice_model_id": str(r.target_voice_model_id) if r.target_voice_model_id else None,
                "reason": r.reason,
                "details": r.details,
                "status": r.status,
                "created_at": r.created_at.isoformat(),
            }
            for r in reports
        ],
        "support_tickets": [
            {
                "id": str(l.id),
                "reference_id": l.target_id,
                "details": l.details_json or {},
                "ip_address": l.ip_address,
                "created_at": l.created_at.isoformat(),
            }
            for l in support_logs
        ],
    }


@router.patch("/abuse-reports/{report_id}", dependencies=[Depends(verify_csrf)])
def admin_update_abuse_report(
    report_id: uuid.UUID,
    body: AdminAbuseStatusRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    report = db.get(AbuseReport, report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Abuse report not found.")
    old_status = report.status
    report.status = body.status
    record_audit_log(
        db,
        action="admin.abuse_report_update",
        target_type="abuse_report",
        target_id=str(report.id),
        actor_user_id=admin.id,
        ip_address=request.client.host if request.client else None,
        details={"from": old_status, "to": body.status},
    )
    db.commit()
    return {"id": str(report.id), "status": report.status}
