"""Admin & Studio Runtime Navigation Management API endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.v1.deps import get_current_user, require_admin, require_super_admin, verify_csrf
from app.db.session import get_db
from app.models.all_models import User
from app.services.studio_navigation import (
    NavItemCreateRequest,
    NavItemUpdateRequest,
    NavPublishRequest,
    NavReorderRequest,
    NavStatusUpdateRequest,
    NavVisibilityUpdateRequest,
    archive_navigation_item,
    check_studio_route_access,
    create_navigation_item,
    get_admin_navigation_state,
    get_studio_runtime_navigation,
    preview_draft_navigation,
    publish_navigation,
    reorder_navigation_items,
    rollback_navigation_version,
    update_item_status,
    update_item_visibility,
    update_navigation_item,
)

router = APIRouter(tags=["Studio Navigation Management"])


# ---------------------------------------------------------------------------
# Studio Runtime Endpoints (Authenticated Studio Users Only)
# ---------------------------------------------------------------------------

@router.get("/studio/navigation")
def api_get_studio_navigation(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return published, access-filtered navigation tree for the authenticated Studio user."""
    return get_studio_runtime_navigation(db, user)


@router.get("/studio/navigation/check-access")
def api_check_studio_route_access(
    route: str = Query(..., min_length=1, max_length=255),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Server-side check preventing URL bypass for COMING_SOON, MAINTENANCE, or DISABLED routes."""
    return check_studio_route_access(db, route, user)


# ---------------------------------------------------------------------------
# Admin Console Endpoints (Isolated Admin Auth + CSRF + Audit Logs)
# ---------------------------------------------------------------------------

@router.get("/admin/studio-navigation")
def api_admin_get_studio_navigation(
    include_archived: bool = Query(default=False),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return get_admin_navigation_state(db, include_archived=include_archived)


@router.get("/admin/studio-navigation/preview")
def api_admin_preview_studio_navigation(
    role: str = Query(default="user", pattern="^(user|admin)$"),
    plan: str = Query(default="free", max_length=64),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return preview_draft_navigation(db, role=role, plan=plan)


@router.post("/admin/studio-navigation/items", dependencies=[Depends(verify_csrf)])
def api_admin_create_navigation_item(
    payload: NavItemCreateRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return create_navigation_item(db, admin, payload)


@router.put("/admin/studio-navigation/items/{item_id}", dependencies=[Depends(verify_csrf)])
def api_admin_update_navigation_item(
    item_id: str,
    payload: NavItemUpdateRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return update_navigation_item(db, admin, item_id, payload)


@router.patch("/admin/studio-navigation/items/{item_id}/status", dependencies=[Depends(verify_csrf)])
def api_admin_update_navigation_status(
    item_id: str,
    payload: NavStatusUpdateRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return update_item_status(db, admin, item_id, payload)


@router.patch("/admin/studio-navigation/items/{item_id}/visibility", dependencies=[Depends(verify_csrf)])
def api_admin_update_navigation_visibility(
    item_id: str,
    payload: NavVisibilityUpdateRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return update_item_visibility(db, admin, item_id, payload)


@router.delete("/admin/studio-navigation/items/{item_id}", dependencies=[Depends(verify_csrf)])
def api_admin_archive_navigation_item(
    item_id: str,
    restore: bool = Query(default=False),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return archive_navigation_item(db, admin, item_id, restore=restore)


@router.post("/admin/studio-navigation/reorder", dependencies=[Depends(verify_csrf)])
def api_admin_reorder_navigation(
    payload: NavReorderRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return reorder_navigation_items(db, admin, payload)


@router.post("/admin/studio-navigation/publish", dependencies=[Depends(verify_csrf)])
def api_admin_publish_navigation(
    payload: NavPublishRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return publish_navigation(db, admin, payload)


@router.post("/admin/studio-navigation/rollback/{version}", dependencies=[Depends(verify_csrf)])
def api_admin_rollback_navigation(
    version: int,
    reason: str = Query(default="Super Admin rollback", min_length=3, max_length=250),
    super_admin: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
):
    """Super Admin ONLY: roll back published Studio navigation to an earlier version."""
    return rollback_navigation_version(db, super_admin, version, reason=reason)
