"""Production-Only Admin Account Provisioning Script (Explicitly Guarded).

Provisions ONLY the official production administrator accounts:
  - admin@rithratana.com   -> SUPER_ADMIN (env: PROD_SUPER_ADMIN_PASSWORD)
  - support@rithratana.com -> ADMIN       (env: PROD_SUPPORT_ADMIN_PASSWORD)

Security Guarantees:
  - Refuses to run unless APP_ENV == "production" AND --confirm-production is passed.
  - NEVER creates or elevates dev@rithratana.com in production.
  - NEVER grants SUPER_ADMIN to support@rithratana.com.
  - NEVER silently overwrites existing account passwords or roles.
  - Records immutable audit_logs entries for every provisioned account.
"""

from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path
from typing import Optional

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "apps" / "api"))

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.admin_rbac import LOCAL_ONLY_SUPER_ADMIN_EMAILS, NEVER_SUPER_ADMIN_EMAILS, is_production_env
from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.all_models import Credit, SystemSetting, User, UserProfile
from app.services.audit import record_audit_log

OFFICIAL_PRODUCTION_ADMINS = (
    ("admin@rithratana.com", "super_admin", "PROD_SUPER_ADMIN_PASSWORD", "MusicKH Production Super Admin"),
    ("support@rithratana.com", "admin", "PROD_SUPPORT_ADMIN_PASSWORD", "MusicKH Production Support Admin"),
)


def provision_production_admins(
    db: Session,
    *,
    app_env: str,
    super_admin_password: Optional[str],
    support_admin_password: Optional[str],
) -> dict[str, str]:
    if not is_production_env(app_env):
        raise RuntimeError("Production provisioning can ONLY execute when APP_ENV=production.")

    passwords = {
        "PROD_SUPER_ADMIN_PASSWORD": (super_admin_password or "").strip(),
        "PROD_SUPPORT_ADMIN_PASSWORD": (support_admin_password or "").strip(),
    }

    results: dict[str, str] = {}
    for email, rbac_role, env_var, display_name in OFFICIAL_PRODUCTION_ADMINS:
        if email in LOCAL_ONLY_SUPER_ADMIN_EMAILS:
            raise RuntimeError(f"Refusing to provision local-only account '{email}' in production.")
        if email in NEVER_SUPER_ADMIN_EMAILS and rbac_role == "super_admin":
            raise RuntimeError(f"Account '{email}' can NEVER be provisioned as SUPER_ADMIN.")

        pw = passwords.get(env_var, "")
        if not pw:
            results[email] = f"skipped (missing {env_var})"
            continue

        existing = db.scalar(select(User).where(User.email == email, User.role == "admin"))
        if existing is not None:
            # Never silently overwrite existing production account roles or passwords
            results[email] = "already_exists (preserved without overwrite)"
            continue

        admin = User(
            email=email,
            password_hash=hash_password(pw),
            role="admin",
            is_active=True,
            is_verified=True,
        )
        db.add(admin)
        db.flush()
        db.add(
            UserProfile(
                user_id=admin.id,
                display_name=display_name,
                preferred_language="en",
                preferred_theme="dark",
            )
        )
        db.add(Credit(user_id=admin.id, balance=0, lifetime_earned=0, lifetime_spent=0))
        db.add(
            SystemSetting(
                key=f"rbac_assign:{admin.id}",
                value_json={"role_slug": rbac_role, "provisioned_env": "production"},
                description=f"Production RBAC role ({rbac_role}) for {email}",
            )
        )
        record_audit_log(
            db,
            action="admin.production_provisioned",
            target_type="user",
            target_id=str(admin.id),
            actor_user_id=None,
            details={"email": email, "rbac_role": rbac_role},
        )
        results[email] = f"created ({rbac_role})"

    db.commit()
    return results


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Provision MusicKH AI production admin accounts safely.")
    parser.add_argument("--confirm-production", action="store_true", required=True)
    args = parser.parse_args()

    env_name = os.getenv("APP_ENV", "").strip()
    if not is_production_env(env_name):
        raise SystemExit("ABORTED: APP_ENV must be 'production' to run production admin provisioning.")

    with SessionLocal() as session:
        summary = provision_production_admins(
            session,
            app_env=env_name,
            super_admin_password=os.getenv("PROD_SUPER_ADMIN_PASSWORD"),
            support_admin_password=os.getenv("PROD_SUPPORT_ADMIN_PASSWORD"),
        )
        print("Production admin provisioning summary:", summary)
