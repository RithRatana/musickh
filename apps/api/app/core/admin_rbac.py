"""Strict Environment-Aware Admin RBAC Policy (SUPER_ADMIN vs ADMIN).

Official Account Policy:
- LOCAL DEVELOPMENT:
    dev@rithratana.com -> SUPER_ADMIN (local development ONLY; NEVER in production)
- PRODUCTION:
    admin@rithratana.com -> SUPER_ADMIN (production ONLY; NEVER auto-seeded in local)
    support@rithratana.com -> ADMIN (regular admin ONLY; NEVER SUPER_ADMIN)

Security Guarantees:
- Never grants privileges based on email address alone; requires verified DB role + RBAC assignment.
- Enforces environment ceilings server-side so cross-environment escalation is impossible.
- Prevents ADMIN from promoting themselves or any other account to SUPER_ADMIN.
"""

from __future__ import annotations

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.all_models import SystemSetting, User

LOCAL_ONLY_SUPER_ADMIN_EMAILS = frozenset({"dev@rithratana.com"})
PRODUCTION_SUPER_ADMIN_EMAILS = frozenset({"admin@rithratana.com"})
NEVER_SUPER_ADMIN_EMAILS = frozenset({"support@rithratana.com"})


def is_production_env(app_env: str) -> bool:
    return (app_env or "").strip().lower() in ("production", "prod")


def is_local_dev_env(app_env: str) -> bool:
    return (app_env or "").strip().lower() in ("development", "dev", "local", "test")


def resolve_effective_admin_rbac_role(db: Session, user: User, app_env: str) -> str:
    """Resolve the verified server-side RBAC role from DB, enforcing environment ceilings."""
    if user.role != "admin" or not user.is_active:
        return "user"

    email = (user.email or "").strip().lower()
    rbac_row = db.scalar(select(SystemSetting).where(SystemSetting.key == f"rbac_assign:{user.id}"))
    # Least-privilege default: never blindly grant super_admin when no explicit assignment exists
    assigned = (
        str(rbac_row.value_json.get("role_slug", "admin")).strip().lower()
        if rbac_row and isinstance(rbac_row.value_json, dict)
        else "admin"
    )

    if assigned == "super_admin":
        # support@rithratana.com must NEVER receive SUPER_ADMIN in any environment
        if email in NEVER_SUPER_ADMIN_EMAILS:
            return "admin"
        # dev@rithratana.com must NEVER receive SUPER_ADMIN in production
        if is_production_env(app_env) and email in LOCAL_ONLY_SUPER_ADMIN_EMAILS:
            return "admin"
        # admin@rithratana.com must NEVER receive SUPER_ADMIN in local dev
        if not is_production_env(app_env) and email in PRODUCTION_SUPER_ADMIN_EMAILS:
            return "admin"

    return assigned


DEFAULT_ROLE_PERMISSIONS: dict[str, dict[str, list[str]]] = {
    "super_admin": {"*": ["*"]},
    "admin": {
        "dashboard": ["view"],
        "users": ["view", "create", "edit"],
        "subscriptions": ["view", "edit"],
        "finance": ["view"],
        "ai_models": ["view", "edit"],
        "jobs": ["view", "edit"],
        "tools": ["view", "edit"],
        "analytics": ["view"],
        "support": ["view", "edit"],
    },
    "administrator": {
        "dashboard": ["view"],
        "users": ["view", "create", "edit"],
        "subscriptions": ["view", "edit"],
        "finance": ["view"],
        "ai_models": ["view", "edit"],
        "jobs": ["view", "edit"],
        "tools": ["view", "edit"],
        "analytics": ["view"],
        "support": ["view", "edit"],
    },
    "finance_admin": {
        "dashboard": ["view"],
        "subscriptions": ["view", "create", "edit"],
        "finance": ["view", "edit", "export"],
        "analytics": ["view", "export"],
    },
    "ai_ops_admin": {
        "dashboard": ["view"],
        "ai_models": ["view", "create", "edit"],
        "jobs": ["view", "edit"],
        "tools": ["view", "edit"],
        "analytics": ["view"],
    },
    "support_admin": {
        "dashboard": ["view"],
        "users": ["view", "edit"],
        "support": ["view", "create", "edit"],
    },
    "security_admin": {
        "dashboard": ["view"],
        "users": ["view"],
        "analytics": ["view"],
    },
    "readonly_analyst": {
        "dashboard": ["view"],
        "analytics": ["view", "export"],
    },
}


def resolve_effective_admin_permissions(db: Session, user: User, app_env: str) -> dict[str, list[str]]:
    """Resolve granular RBAC permissions for an authenticated admin from DB overrides or defaults."""
    effective_role = resolve_effective_admin_rbac_role(db, user, app_env)
    if effective_role == "user":
        return {}
    if effective_role == "super_admin":
        return {"*": ["*"]}

    custom_row = db.scalar(select(SystemSetting).where(SystemSetting.key == f"rbac_role:{effective_role}"))
    if custom_row and isinstance(custom_row.value_json, dict):
        perms = custom_row.value_json.get("permissions")
        if isinstance(perms, dict):
            return {
                str(k): [str(a) for a in v] if isinstance(v, list) else ["view"]
                for k, v in perms.items()
            }
    return DEFAULT_ROLE_PERMISSIONS.get(effective_role, DEFAULT_ROLE_PERMISSIONS["admin"])


def has_admin_permission(permissions: dict[str, list[str]], category: str, action: str = "view") -> bool:
    if "*" in permissions:
        return True
    cat_actions = permissions.get(category, [])
    return "*" in cat_actions or action in cat_actions


def assert_can_assign_role(
    *,
    actor: User,
    actor_rbac_role: str,
    target: User,
    new_role_slug: str,
    app_env: str,
) -> None:
    """Enforce strict server-side authorization for Admin RBAC role mutations."""
    normalized_role = (new_role_slug or "").strip().lower()
    target_email = (target.email or "").strip().lower()

    if actor_rbac_role != "super_admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only an authorized Super Admin can manage Admin roles and permissions.",
        )

    if target.id == actor.id and normalized_role != "super_admin":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot self-demote your own Super Admin privileges.",
        )

    if normalized_role == "super_admin":
        if target_email in NEVER_SUPER_ADMIN_EMAILS:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Account '{target_email}' is restricted to ADMIN and cannot be granted SUPER_ADMIN.",
            )
        if is_production_env(app_env) and target_email in LOCAL_ONLY_SUPER_ADMIN_EMAILS:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Local development account '{target_email}' cannot receive SUPER_ADMIN in production.",
            )
        if not is_production_env(app_env) and target_email in PRODUCTION_SUPER_ADMIN_EMAILS:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Production account '{target_email}' cannot be elevated to SUPER_ADMIN in local development.",
            )
