"""Integration and security tests for database-driven Studio Navigation Management."""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import get_settings
from app.core.security import create_access_token, generate_csrf_token, hash_password, hash_token
from app.db.session import Base, get_db
from app.main import app
from app.models.all_models import AuditLog, SessionRecord, SystemSetting, User
from app.services.studio_navigation import invalidate_navigation_cache


@pytest.fixture()
def nav_env():
    invalidate_navigation_cache()
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db

    db = TestingSessionLocal()
    settings = get_settings()

    def make_user(email: str, role: str, scope: str, credits: int = 100):
        u = User(
            id=uuid.uuid4(),
            email=email,
            password_hash=hash_password("TestPass123!"),
            role=role,
            is_active=True,
            is_verified=True,
            approval_status="APPROVED",
        )
        db.add(u)
        db.flush()
        tok = create_access_token(
            str(u.id),
            role,
            settings.SECRET_KEY,
            expires_minutes=60,
            extra={"scope": scope},
        )
        sess = SessionRecord(
            id=uuid.uuid4(),
            user_id=u.id,
            token_hash=hash_token(tok),
            expires_at=datetime.now(timezone.utc) + timedelta(hours=1),
        )
        db.add(sess)
        db.commit()
        csrf = generate_csrf_token(str(sess.id), settings.CSRF_SECRET_KEY)
        return u, tok, csrf

    super_admin, super_tok, super_csrf = make_user("dev@rithratana.com", "admin", "admin")
    db.add(SystemSetting(key=f"rbac_assign:{super_admin.id}", value_json={"role_slug": "super_admin"}))
    db.commit()
    regular_admin, admin_tok, admin_csrf = make_user("support@rithratana.com", "admin", "admin")
    studio_user, user_tok, user_csrf = make_user("creator@musickh.com", "user", "user")

    client = TestClient(app)
    yield {
        "client": client,
        "db": db,
        "super_admin": (super_admin, super_tok, super_csrf),
        "regular_admin": (regular_admin, admin_tok, admin_csrf),
        "studio_user": (studio_user, user_tok, user_csrf),
    }

    db.close()
    app.dependency_overrides.clear()
    invalidate_navigation_cache()


def _auth_headers(tok: str, csrf: str | None = None) -> dict[str, str]:
    h = {"Authorization": f"Bearer {tok}"}
    if csrf:
        h["X-CSRF-Token"] = csrf
    return h


def test_default_seed_has_exact_7_main_menus_and_10_submenus(nav_env):
    client = nav_env["client"]
    _, user_tok, _ = nav_env["studio_user"]

    res = client.get("/api/v1/studio/navigation", headers=_auth_headers(user_tok))
    assert res.status_code == 200
    data = res.json()
    assert data["version"] == 1
    roots = data["items"]
    assert [r["menu_key"] for r in roots] == [
        "home",
        "create_music",
        "my_music",
        "my_playlists",
        "credits_usage",
        "subscription",
        "settings",
    ]

    create_group = next(r for r in roots if r["menu_key"] == "create_music")
    assert [c["menu_key"] for c in create_group["children"]] == [
        "ai_music_generator",
        "lyrics_to_song",
        "instrumental_generator",
        "song_extension",
        "music_remix",
        "ai_cover_generator",
    ]

    my_music_group = next(r for r in roots if r["menu_key"] == "my_music")
    assert [c["menu_key"] for c in my_music_group["children"]] == [
        "all_songs",
        "projects",
        "favorites",
        "recently_played",
    ]

    # Coming soon items are non-clickable and carry localized EN/KH labels
    ext = next(c for c in create_group["children"] if c["menu_key"] == "song_extension")
    assert ext["status"] == "COMING_SOON"
    assert ext["clickable"] is False
    assert ext["status_label_en"] == "Coming Soon"
    assert ext["status_label_km"] == "ឆាប់ៗនេះ"


def test_studio_user_cannot_access_admin_navigation_apis(nav_env):
    client = nav_env["client"]
    _, user_tok, _ = nav_env["studio_user"]

    res = client.get("/api/v1/admin/studio-navigation", headers=_auth_headers(user_tok))
    assert res.status_code == 403


def test_admin_crud_validation_preview_publish_and_audit_logs(nav_env):
    client = nav_env["client"]
    db = nav_env["db"]
    _, admin_tok, admin_csrf = nav_env["regular_admin"]
    _, user_tok, _ = nav_env["studio_user"]

    # 1. Reject unapproved external URL
    bad_ext = client.post(
        "/api/v1/admin/studio-navigation/items",
        headers=_auth_headers(admin_tok, admin_csrf),
        json={
            "menu_key": "evil_link",
            "label_en": "Evil",
            "label_km": "Evil",
            "icon": "ExternalLink",
            "route_path": "https://evil.example.com/phish",
            "is_external": True,
        },
    )
    assert bad_ext.status_code == 422

    # 2. Create a new COMING_SOON menu item in draft
    create_res = client.post(
        "/api/v1/admin/studio-navigation/items",
        headers=_auth_headers(admin_tok, admin_csrf),
        json={
            "menu_key": "ai_mastering",
            "label_en": "AI Mastering",
            "label_km": "ម៉ាស្ទ័រ AI",
            "description_en": "Automated studio mastering",
            "description_km": "ម៉ាស្ទ័រស្វ័យប្រវត្តិ",
            "icon": "Sliders",
            "route_path": "/ai-mastering",
            "display_order": 80,
            "status": "COMING_SOON",
            "required_feature_key": "ai_mastering",
        },
    )
    assert create_res.status_code == 200
    created = create_res.json()

    # 3. Duplicate key must be rejected with 409
    dup_res = client.post(
        "/api/v1/admin/studio-navigation/items",
        headers=_auth_headers(admin_tok, admin_csrf),
        json={
            "menu_key": "ai_mastering",
            "label_en": "Dup",
            "label_km": "Dup",
            "icon": "Sliders",
        },
    )
    assert dup_res.status_code == 409

    # 4. Draft item appears in Preview, but NOT yet in published Studio nav
    prev = client.get("/api/v1/admin/studio-navigation/preview", headers=_auth_headers(admin_tok)).json()
    assert any(i["menu_key"] == "ai_mastering" for i in prev["items"])

    studio_before = client.get("/api/v1/studio/navigation", headers=_auth_headers(user_tok)).json()
    assert not any(i["menu_key"] == "ai_mastering" for i in studio_before["items"])

    # 5. Publish -> Studio immediately reflects v2 without rebuild
    pub = client.post(
        "/api/v1/admin/studio-navigation/publish",
        headers=_auth_headers(admin_tok, admin_csrf),
        json={"change_summary": "Add AI Mastering Coming Soon menu"},
    )
    assert pub.status_code == 200
    assert pub.json()["published_version"] == 2

    studio_after = client.get("/api/v1/studio/navigation", headers=_auth_headers(user_tok)).json()
    assert studio_after["version"] == 2
    assert any(i["menu_key"] == "ai_mastering" for i in studio_after["items"])

    # 6. Route check blocks COMING_SOON manual URL navigation
    chk = client.get(
        "/api/v1/studio/navigation/check-access?route=/ai-mastering",
        headers=_auth_headers(user_tok),
    )
    assert chk.status_code == 200
    assert chk.json()["allowed"] is False
    assert chk.json()["status"] == "COMING_SOON"

    # 7. Archive & publish hides item from Studio
    arch = client.delete(
        f"/api/v1/admin/studio-navigation/items/{created['id']}",
        headers=_auth_headers(admin_tok, admin_csrf),
    )
    assert arch.status_code == 200
    assert arch.json()["is_archived"] is True

    # 8. Audit logs recorded
    audits = db.scalars(select(AuditLog).where(AuditLog.target_type == "studio_navigation")).all()
    actions = {a.action for a in audits}
    assert "studio_navigation.item.create" in actions
    assert "studio_navigation.publish" in actions
    assert "studio_navigation.item.archive" in actions


def test_rollback_is_super_admin_only_and_backend_enforces_maintenance_status(nav_env):
    client = nav_env["client"]
    _, admin_tok, admin_csrf = nav_env["regular_admin"]
    _, super_tok, super_csrf = nav_env["super_admin"]
    _, user_tok, user_csrf = nav_env["studio_user"]

    # Fetch ai_music_generator item
    state = client.get("/api/v1/admin/studio-navigation", headers=_auth_headers(admin_tok)).json()
    ai_music = next(i for i in state["items"] if i["menu_key"] == "ai_music_generator")

    # Set ai_music_generator to MAINTENANCE and publish
    st_res = client.patch(
        f"/api/v1/admin/studio-navigation/items/{ai_music['id']}/status",
        headers=_auth_headers(admin_tok, admin_csrf),
        json={"status": "MAINTENANCE"},
    )
    assert st_res.status_code == 200
    pub_res = client.post(
        "/api/v1/admin/studio-navigation/publish",
        headers=_auth_headers(admin_tok, admin_csrf),
        json={"change_summary": "Put AI Music Generator in maintenance"},
    )
    assert pub_res.status_code == 200

    # Direct API call to POST /jobs/music remains blocked by the authoritative
    # Coming Soon availability policy.
    job_res = client.post(
        "/api/v1/jobs/music",
        headers=_auth_headers(user_tok, user_csrf),
        json={"title": "Test", "prompt": "Khmer pop test", "duration_seconds": 30},
    )
    # MAINTENANCE is an operational outage state, so the API returns 503.
    assert job_res.status_code == 503

    # Regular admin CANNOT roll back (403)
    rb_denied = client.post(
        "/api/v1/admin/studio-navigation/rollback/1?reason=Try+rollback",
        headers=_auth_headers(admin_tok, admin_csrf),
    )
    assert rb_denied.status_code == 403

    # Super Admin CAN roll back to v1 -> restores ACTIVE status
    rb_ok = client.post(
        "/api/v1/admin/studio-navigation/rollback/1?reason=Restore+active+state",
        headers=_auth_headers(super_tok, super_csrf),
    )
    assert rb_ok.status_code == 200
    assert rb_ok.json()["published_version"] == 3

    chk = client.get(
        "/api/v1/studio/navigation/check-access?route=/create",
        headers=_auth_headers(user_tok),
    )
    assert chk.status_code == 200
    assert chk.json()["allowed"] is False
    assert chk.json()["status"] == "COMING_SOON"


def test_approved_five_tool_availability_matrix(nav_env):
    client = nav_env["client"]
    _, user_tok, _ = nav_env["studio_user"]
    headers = _auth_headers(user_tok)

    routes = {
        "/create": (False, "COMING_SOON"),
        "/dashboard/lyrics-studio": (False, "COMING_SOON"),
        "/dashboard/voice-studio": (True, "ACTIVE"),
        "/dashboard/cover-art-studio": (False, "COMING_SOON"),
        "/separation": (False, "COMING_SOON"),
    }
    for route, (allowed, expected_status) in routes.items():
        result = client.get(
            "/api/v1/studio/navigation/check-access",
            params={"route": route},
            headers=headers,
        )
        assert result.status_code == 200
        body = result.json()
        assert body["allowed"] is allowed, route
        assert body["status"] == expected_status, route
