"""Idempotent database seed script for KH MUSIC AI VOICE."""

from __future__ import annotations

import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "apps" / "api"))

from sqlalchemy import select
from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.all_models import (
    Credit,
    CreditTransaction,
    Plan,
    SystemSetting,
    User,
    UserProfile,
    VoiceModel,
)


def sync_local_dev_admin(db) -> None:
    """Local Development Admin Provisioning (env-driven ONLY; never runs in production)."""
    app_env = os.getenv("APP_ENV", "development").lower().strip()
    if app_env not in ("development", "dev", "local"):
        print("Skipping local admin provisioning outside development environment.")
        return

    from datetime import datetime, timezone
    from app.models.all_models import SessionRecord

    # Disable legacy hardcoded local dev accounts and revoke their sessions
    legacy_users = db.scalars(
        select(User).where(User.email.like("%@khmusic.local"))
    ).all()
    now = datetime.now(timezone.utc)
    disabled_count = 0
    for legacy in legacy_users:
        if legacy.is_active:
            legacy.is_active = False
            disabled_count += 1
        for sess in db.scalars(
            select(SessionRecord).where(
                SessionRecord.user_id == legacy.id,
                SessionRecord.revoked_at.is_(None),
            )
        ).all():
            sess.revoked_at = now

    admin_email = (os.getenv("LOCAL_ADMIN_EMAIL") or "").strip().lower()
    admin_password = os.getenv("LOCAL_ADMIN_PASSWORD") or ""
    if admin_email in ("admin@rithratana.com", "support@rithratana.com"):
        raise RuntimeError(
            f"Refusing to seed production account '{admin_email}' in local development."
        )
    if admin_email and admin_password:
        existing_admin = db.scalar(
            select(User).where(User.email == admin_email, User.role == "admin")
        )
        if not existing_admin:
            admin = User(
                email=admin_email,
                password_hash=hash_password(admin_password),
                role="admin",
                is_active=True,
                is_verified=True,
            )
            db.add(admin)
            db.flush()
            db.add(
                UserProfile(
                    user_id=admin.id,
                    display_name="Local Super Admin",
                    bio="Local Development Super Administrator",
                    preferred_language="en",
                    preferred_theme="dark",
                )
            )
            db.add(Credit(user_id=admin.id, balance=5000, lifetime_earned=5000, lifetime_spent=0))
            db.add(
                CreditTransaction(
                    user_id=admin.id,
                    amount=5000,
                    balance_after=5000,
                    tx_type="signup_bonus",
                    description="Initial local development super admin credits",
                )
            )
            admin_obj = admin
        else:
            existing_admin.password_hash = hash_password(admin_password)
            existing_admin.role = "admin"
            existing_admin.is_active = True
            existing_admin.is_verified = True
            existing_admin.deleted_at = None
            admin_obj = existing_admin

        # Ensure explicit SUPER_ADMIN RBAC assignment
        rbac_key = f"rbac_assign:{admin_obj.id}"
        rbac_row = db.scalar(select(SystemSetting).where(SystemSetting.key == rbac_key))
        if not rbac_row:
            db.add(
                SystemSetting(
                    key=rbac_key,
                    value_json={"role_slug": "super_admin"},
                    description="Local development SUPER_ADMIN RBAC role assignment",
                )
            )
        else:
            rbac_row.value_json = {"role_slug": "super_admin"}
        print(f"Local dev SUPER_ADMIN synced: {admin_email} (disabled legacy accounts: {disabled_count})")
    else:
        print("LOCAL_ADMIN_EMAIL / LOCAL_ADMIN_PASSWORD not set; skipping local admin seed.")

    user_email = (os.getenv("LOCAL_USER_EMAIL") or "").strip().lower()
    user_password = os.getenv("LOCAL_USER_PASSWORD") or ""
    if user_email and user_password:
        existing_user = db.scalar(
            select(User).where(User.email == user_email, User.role == "user")
        )
        if not existing_user:
            normal_user = User(
                email=user_email,
                password_hash=hash_password(user_password),
                role="user",
                is_active=True,
                is_verified=True,
            )
            db.add(normal_user)
            db.flush()
            db.add(
                UserProfile(
                    user_id=normal_user.id,
                    display_name="Local Studio User",
                    bio="Local Development User Account",
                    preferred_language="km",
                    preferred_theme="dark",
                )
            )
            db.add(Credit(user_id=normal_user.id, balance=500, lifetime_earned=500, lifetime_spent=0))
            db.add(
                CreditTransaction(
                    user_id=normal_user.id,
                    amount=500,
                    balance_after=500,
                    tx_type="signup_bonus",
                    description="Initial local development studio user credits",
                )
            )
        else:
            existing_user.password_hash = hash_password(user_password)
            existing_user.role = "user"
            existing_user.is_active = True
            existing_user.is_verified = True
            existing_user.deleted_at = None
        print(f"Local dev USER synced: {user_email}")
    else:
        print("LOCAL_USER_EMAIL / LOCAL_USER_PASSWORD not set; skipping local user seed.")


def run_seed(admin_only: bool = False) -> None:
    db = SessionLocal()
    try:
        if admin_only:
            sync_local_dev_admin(db)
            db.commit()
            return
        # 1. Seed Plans
        plans_data = [
            {
                "name": "Free Studio",
                "slug": "free",
                "monthly_credits": 100,
                "price_usd": 0.00,
                "max_concurrent_jobs": 1,
                "features_json": {"max_duration_sec": 60, "batch_limit": 2},
            },
            {
                "name": "Creator",
                "slug": "creator",
                "monthly_credits": 1000,
                "price_usd": 19.00,
                "max_concurrent_jobs": 3,
                "features_json": {"max_duration_sec": 180, "batch_limit": 10},
            },
            {
                "name": "Pro Studio",
                "slug": "pro",
                "monthly_credits": 5000,
                "price_usd": 49.00,
                "max_concurrent_jobs": 8,
                "features_json": {"max_duration_sec": 300, "batch_limit": 25},
            },
        ]
        for p in plans_data:
            if not db.scalar(select(Plan).where(Plan.slug == p["slug"])):
                db.add(Plan(**p))

        # 2. Seed Authorized / Original Voice Models (No unauthorized celebrity models)
        voice_models = [
            {
                "name": "Mekong Acoustic Male",
                "slug": "mekong-acoustic-male",
                "description": "Warm baritone original studio voice trained with explicit performer consent for Khmer & English acoustic ballads.",
                "language": "km/en",
                "license_type": "authorized_original",
                "model_path": "models/rvc/mekong_acoustic_male.pth",
                "index_path": "models/rvc/mekong_acoustic_male.index",
            },
            {
                "name": "Phnom Penh Studio Female",
                "slug": "phnom-penh-studio-female",
                "description": "Clear soprano studio vocalist licensed for pop, indie, and bilingual vocal production.",
                "language": "km/en",
                "license_type": "authorized_original",
                "model_path": "models/rvc/phnom_penh_female.pth",
                "index_path": "models/rvc/phnom_penh_female.index",
            },
            {
                "name": "Khmer Classical Narrator",
                "slug": "khmer-classical-narrator",
                "description": "Resonant storytelling voice model suitable for traditional instrumentation and spoken-word intros.",
                "language": "km",
                "license_type": "authorized_original",
                "model_path": "models/rvc/khmer_narrator.pth",
                "index_path": "models/rvc/khmer_narrator.index",
            },
            {
                "name": "Warm Lo-Fi Vocalist",
                "slug": "warm-lofi-vocalist",
                "description": "Soft breathy mid-range voice model licensed under CC-BY studio contributor agreement.",
                "language": "en",
                "license_type": "cc_by_contributor",
                "model_path": "models/rvc/warm_lofi.pth",
                "index_path": "models/rvc/warm_lofi.index",
            },
        ]
        for vm in voice_models:
            if not db.scalar(select(VoiceModel).where(VoiceModel.slug == vm["slug"])):
                db.add(VoiceModel(**vm))

        # 3. Seed System Settings
        default_settings = [
            ("ai_mock_mode", {"enabled": True}, "Enable mock AI inference for local CPU/Apple Silicon dev"),
            ("gpu_daily_spend_limit_usd", {"limit": 25.0}, "Daily RunPod GPU spend cap in USD"),
            ("gpu_max_concurrent_jobs", {"limit": 2}, "Maximum concurrent GPU jobs"),
            ("credit_costs", {"music_gen": 10, "rvc_convert": 8, "vocal_separate": 6}, "Credit cost per job type"),
        ]
        for key, val, desc in default_settings:
            if not db.scalar(select(SystemSetting).where(SystemSetting.key == key)):
                db.add(SystemSetting(key=key, value_json=val, description=desc))

        sync_local_dev_admin(db)
        db.commit()
        print("Seed completed successfully.")
    finally:
        db.close()


if __name__ == "__main__":
    run_seed(admin_only="--admin-only" in sys.argv)
