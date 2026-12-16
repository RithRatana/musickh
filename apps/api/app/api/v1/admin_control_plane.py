"""Admin Control Plane & Studio Runtime Policy API endpoints."""

from __future__ import annotations

import copy

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.v1.deps import get_current_user, require_admin, verify_csrf
from app.db.session import get_db
from app.models.all_models import Plan, Subscription, SystemSetting, User
from app.services.control_plane import (
    ControlPlaneUpdateRequest,
    get_control_plane_state,
    effective_tool_availability,
    rollback_control_plane_config,
    update_control_plane_config,
)

router = APIRouter(tags=["Admin Control Plane"])


@router.get("/admin/control-plane/config")
def get_admin_control_plane_config(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return get_control_plane_state(db)


@router.put("/admin/control-plane/config", dependencies=[Depends(verify_csrf)])
def put_admin_control_plane_config(
    payload: ControlPlaneUpdateRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return update_control_plane_config(db, admin, payload)


@router.post("/admin/control-plane/config/rollback/{version}", dependencies=[Depends(verify_csrf)])
def post_rollback_control_plane_config(
    version: int,
    reason: str = Query(default="Administrator rollback", min_length=3, max_length=250),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return rollback_control_plane_config(db, admin, version, reason=reason)


@router.get("/studio/runtime-config")
def get_studio_runtime_config(db: Session = Depends(get_db)):
    """Read-only non-secret runtime configuration consumed by Studio."""
    state = get_control_plane_state(db, include_history=False)
    config = copy.deepcopy(state["config"])
    for tool_cfg in (config.get("tools") or {}).values():
        tool_cfg["availability"] = effective_tool_availability(tool_cfg)
    return {
        "version": state["version"],
        "updated_at": state["updated_at"],
        "config": config,
    }


@router.get("/studio/plans")
def get_studio_plans(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Read-only Admin-managed active subscription plans & current user's active subscription."""
    plans = db.scalars(
        select(Plan).where(Plan.is_active.is_(True)).order_by(Plan.price_usd.asc(), Plan.monthly_credits.asc())
    ).all()
    active_sub = db.scalar(
        select(Subscription)
        .where(Subscription.user_id == user.id, Subscription.status == "active")
        .order_by(Subscription.created_at.desc())
        .limit(1)
    )
    active_plan = db.scalar(select(Plan).where(Plan.id == active_sub.plan_id)) if active_sub else None

    return {
        "active_subscription": {
            "id": str(active_sub.id),
            "status": active_sub.status,
            "plan_slug": active_plan.slug if active_plan else None,
            "plan_name": active_plan.name if active_plan else None,
            "monthly_credits": active_plan.monthly_credits if active_plan else 0,
            "max_concurrent_jobs": active_plan.max_concurrent_jobs if active_plan else 2,
            "current_period_end": active_sub.current_period_end.isoformat() if active_sub.current_period_end else None,
        }
        if active_sub
        else None,
        "plans": [
            {
                "id": str(p.id),
                "name": p.name,
                "slug": p.slug,
                "monthly_credits": int(p.monthly_credits),
                "price_usd": float(p.price_usd),
                "max_concurrent_jobs": int(p.max_concurrent_jobs),
                "features": p.features_json if isinstance(p.features_json, dict) else {},
            }
            for p in plans
        ],
    }


def _is_public_pricing_enabled(db: Session) -> bool:
    flag_row = db.scalar(select(SystemSetting).where(SystemSetting.key == "feature_flag:public_pricing_enabled"))
    if flag_row and isinstance(flag_row.value_json, dict) and "enabled" in flag_row.value_json:
        return bool(flag_row.value_json.get("enabled"))
    state = get_control_plane_state(db)
    flags = (state.get("config") or {}).get("feature_flags") or {}
    return bool(flags.get("public_pricing_enabled", False))


@router.get("/public/plans")
def get_public_plans(db: Session = Depends(get_db)):
    """Read-only public listing of active subscription plans for the public /pricing page."""
    enabled = _is_public_pricing_enabled(db)
    if not enabled:
        return {"enabled": False, "plans": []}
    plans = db.scalars(
        select(Plan).where(Plan.is_active.is_(True)).order_by(Plan.price_usd.asc(), Plan.monthly_credits.asc())
    ).all()
    return {
        "enabled": True,
        "plans": [
            {
                "id": str(p.id),
                "name": p.name,
                "slug": p.slug,
                "monthly_credits": int(p.monthly_credits),
                "price_usd": float(p.price_usd),
                "max_concurrent_jobs": int(p.max_concurrent_jobs),
                "features": p.features_json if isinstance(p.features_json, dict) else {},
            }
            for p in plans
        ],
    }


@router.get("/public/announcements")
def get_public_announcements(
    limit: int = Query(default=6, ge=1, le=20),
    db: Session = Depends(get_db),
):
    """Read-only public feed of platform announcements published from Admin Console (no PII)."""
    rows = db.scalars(
        select(SystemSetting)
        .where(SystemSetting.key.like("announcements:%"))
        .order_by(SystemSetting.updated_at.desc())
        .limit(limit)
    ).all()
    items = []
    for row in rows:
        data = row.value_json if isinstance(row.value_json, dict) else {}
        meta = data.get("metadata") if isinstance(data.get("metadata"), dict) else {}
        status_val = str(meta.get("status") or data.get("status") or "published").lower()
        if status_val in {"draft", "archived", "hidden"}:
            continue
        items.append(
            {
                "id": row.key.split(":", 1)[1],
                "slug": str(data.get("slug") or row.key.split(":", 1)[1]),
                "title": str(data.get("title") or "").strip(),
                "description": str(data.get("description") or "").strip(),
                "category": str(meta.get("category") or "Platform Update"),
                "created_at": str(data.get("created_at") or (row.updated_at.isoformat() if row.updated_at else "")),
            }
        )
    return {"items": items, "total": len(items)}
