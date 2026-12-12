"""Phase 2.1 — RVC consent persistence, retry security, and copyright takedown tests.

Covers:
- RVC submit rejects missing consent / rights confirmation.
- RVC submit persists voice_authorization_confirmed, original_audio_rights_confirmed,
  and writes exactly one VoiceModelAuthorization record tied to the job.
- Retry never auto-approves consent; fresh explicit consent is required.
- Takedown intake is public and requires good-faith confirmation.
- Admin review is separate from customer auth and cannot deactivate protected voices.
"""

from __future__ import annotations

import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.v1.deps import get_current_user, require_admin, verify_csrf
from app.db.session import Base, get_db
from app.main import app
from app.models.all_models import (
    ConversionJob,
    TakedownRequest,
    UploadedFile,
    User,
    VoiceModel,
    VoiceModelAuthorization,
)
from app.schemas.common import RVCConvertRequest

PROTECTED_SLUG = "authorized-khmer-male-rvc-v2"


def _make_db():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    return sessionmaker(autocommit=False, autoflush=False, bind=engine)


def _seed(db):
    user = User(id=uuid.uuid4(), email="rvc-test@example.com", password_hash="x", role="user", is_active=True)
    admin = User(id=uuid.uuid4(), email="admin-rvc@example.com", password_hash="x", role="admin", is_active=True)
    upload = UploadedFile(
        id=uuid.uuid4(),
        user_id=user.id,
        storage_key="uploads/test.wav",
        original_filename="test.wav",
        mime_type="audio/wav",
        size_bytes=1024,
    )
    vm = VoiceModel(
        id=uuid.uuid4(),
        name="Protected Male",
        slug=PROTECTED_SLUG,
        model_path="models/rvc/keo-sarath.pth",
        index_path="models/rvc/keo-sarath.index",
        license_type="authorized_original",
        is_active=True,
    )
    db.add_all([user, admin, upload, vm])
    db.commit()
    return user, admin, upload, vm


def _override(db, user):
    def override_db():
        try:
            yield db
        finally:
            pass

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[verify_csrf] = lambda: None
    app.dependency_overrides[get_current_user] = lambda: user


def _cleanup():
    app.dependency_overrides.clear()


# --- Consent schema defaults (fail closed) ---------------------------------

def test_rvc_request_defaults_consent_to_false():
    body = RVCConvertRequest(source_file_id=uuid.uuid4())
    assert body.consent_confirmed is False
    assert body.original_audio_rights_confirmed is False


# --- Submit persistence ----------------------------------------------------

def test_rvc_submit_rejects_missing_consent(monkeypatch):
    SessionLocal = _make_db()
    db = SessionLocal()
    user, admin, upload, vm = _seed(db)

    # Bypass queue/provider/stüb checks; we only test the consent gate.
    import app.api.v1.jobs as jobs_mod

    monkeypatch.setattr(jobs_mod, "_enforce_ai_provider_ready", lambda db, name: "mock")
    monkeypatch.setattr(jobs_mod, "enforce_studio_tool_policy", lambda db, tool: {})
    monkeypatch.setattr(jobs_mod, "debit_credits", lambda *a, **k: None)

    _override(db, user)
    try:
        client = TestClient(app)
        res = client.post(
            "/api/v1/jobs/rvc",
            json={"source_file_id": str(upload.id), "voice_model_id": str(vm.id)},
        )
        assert res.status_code == 400
        assert "consent" in res.json()["detail"].lower()
        # No job should have been created.
        assert db.scalar(select(ConversionJob).where(ConversionJob.user_id == user.id)) is None
    finally:
        _cleanup()


def test_rvc_submit_persists_consent_and_authorization(monkeypatch):
    SessionLocal = _make_db()
    db = SessionLocal()
    user, admin, upload, vm = _seed(db)

    import app.api.v1.jobs as jobs_mod

    monkeypatch.setattr(jobs_mod, "_enforce_ai_provider_ready", lambda db, name: "mock")
    monkeypatch.setattr(jobs_mod, "enforce_studio_tool_policy", lambda db, tool: {})
    monkeypatch.setattr(jobs_mod, "debit_credits", lambda *a, **k: None)

    class _QRes:
        ok = True
        job_id = "queued"

    class _Queue:
        def enqueue_job(self, *a, **k):
            return _QRes()

    monkeypatch.setattr(jobs_mod, "_queue", lambda: _Queue())
    monkeypatch.setattr(jobs_mod, "_require_enqueued", lambda res: None)

    _override(db, user)
    try:
        client = TestClient(app)
        res = client.post(
            "/api/v1/jobs/rvc",
            json={
                "source_file_id": str(upload.id),
                "voice_model_id": str(vm.id),
                "consent_confirmed": True,
                "original_audio_rights_confirmed": True,
            },
        )
        assert res.status_code == 202, res.text
        job = db.scalar(select(ConversionJob).where(ConversionJob.user_id == user.id))
        assert job is not None
        assert job.voice_authorization_confirmed is True
        assert job.original_audio_rights_confirmed is True

        auths = db.scalars(
            select(VoiceModelAuthorization).where(VoiceModelAuthorization.conversion_job_id == job.id)
        ).all()
        assert len(auths) == 1
        assert auths[0].voice_rights_confirmed is True
        assert auths[0].source_audio_rights_confirmed is True
        assert auths[0].voice_model_id == vm.id
        assert auths[0].attestation_text
    finally:
        _cleanup()


# --- Retry security --------------------------------------------------------

def test_retry_rvc_requires_fresh_consent(monkeypatch):
    SessionLocal = _make_db()
    db = SessionLocal()
    user, admin, upload, vm = _seed(db)

    job = ConversionJob(
        user_id=user.id,
        idempotency_key="retry-test-1",
        source_file_id=upload.id,
        voice_model_id=vm.id,
        status="failed",
        voice_authorization_confirmed=True,
        original_audio_rights_confirmed=True,
    )
    db.add(job)
    db.commit()

    import app.api.v1.jobs as jobs_mod

    monkeypatch.setattr(jobs_mod, "enforce_studio_tool_policy", lambda db, tool: {})

    _override(db, user)
    try:
        client = TestClient(app)
        # No body -> no fresh consent -> must be rejected, despite the original
        # job having consent persisted.
        res = client.post(f"/api/v1/jobs/rvc/{job.id}/retry")
        assert res.status_code == 400
        assert "fresh consent" in res.json()["detail"].lower()

        # Body present but consent not granted -> still rejected.
        res2 = client.post(
            f"/api/v1/jobs/rvc/{job.id}/retry",
            json={"consent_confirmed": False, "original_audio_rights_confirmed": False},
        )
        assert res2.status_code == 400
    finally:
        _cleanup()


# --- Takedown intake & review ----------------------------------------------

def test_takedown_intake_is_public_and_requires_good_faith(monkeypatch):
    SessionLocal = _make_db()
    db = SessionLocal()
    user, admin, upload, vm = _seed(db)

    def override_db():
        try:
            yield db
        finally:
            pass

    app.dependency_overrides[get_db] = override_db
    try:
        client = TestClient(app)
        # Missing good faith -> 400
        bad = client.post(
            "/api/v1/copyright/takedown",
            json={
                "reporter_name": "Jane Doe",
                "reporter_email": "jane@example.com",
                "target_type": "voice_model",
                "target_reference": PROTECTED_SLUG,
                "claim": "This voice is used without my permission here.",
                "good_faith_confirmed": False,
            },
        )
        assert bad.status_code == 400

        ok = client.post(
            "/api/v1/copyright/takedown",
            json={
                "reporter_name": "Jane Doe",
                "reporter_email": "jane@example.com",
                "target_type": "voice_model",
                "target_reference": PROTECTED_SLUG,
                "claim": "This voice is used without my permission here.",
                "good_faith_confirmed": True,
            },
        )
        assert ok.status_code == 201, ok.text
        notice = db.scalar(select(TakedownRequest))
        assert notice is not None
        assert notice.status == "received"
        assert notice.target_voice_model_id == vm.id
    finally:
        _cleanup()


def test_admin_review_cannot_deactivate_protected_voice(monkeypatch):
    SessionLocal = _make_db()
    db = SessionLocal()
    user, admin, upload, vm = _seed(db)

    notice = TakedownRequest(
        reporter_name="X",
        reporter_email="x@example.com",
        target_type="voice_model",
        target_reference=PROTECTED_SLUG,
        target_voice_model_id=vm.id,
        claim="claim text long enough",
        good_faith_confirmed=True,
        status="received",
    )
    db.add(notice)
    db.commit()

    _override(db, admin)
    try:
        client = TestClient(app)
        res = client.post(
            f"/api/v1/admin/copyright/takedowns/{notice.id}/review",
            json={"status": "actioned", "deactivate_voice_model_id": str(vm.id)},
        )
        assert res.status_code == 403
        db.refresh(vm)
        assert vm.is_active is True  # untouched
    finally:
        _cleanup()


def test_retry_rvc_with_fresh_consent_succeeds_and_records_authorization(monkeypatch):
    SessionLocal = _make_db()
    db = SessionLocal()
    user, admin, upload, vm = _seed(db)

    job = ConversionJob(
        user_id=user.id,
        idempotency_key="retry-test-ok",
        source_file_id=upload.id,
        voice_model_id=vm.id,
        status="failed",
        voice_authorization_confirmed=True,
        original_audio_rights_confirmed=True,
    )
    db.add(job)
    db.commit()

    import app.api.v1.jobs as jobs_mod

    monkeypatch.setattr(jobs_mod, "_enforce_ai_provider_ready", lambda db, name: "mock")
    monkeypatch.setattr(jobs_mod, "enforce_studio_tool_policy", lambda db, tool: {})
    monkeypatch.setattr(jobs_mod, "debit_credits", lambda *a, **k: None)

    class _Queue:
        def enqueue_job(self, *a, **k):
            return {"enqueued": True, "job_id": "queued-retry"}

    monkeypatch.setattr(jobs_mod, "_queue", lambda: _Queue())

    _override(db, user)
    try:
        client = TestClient(app)
        res = client.post(
            f"/api/v1/jobs/rvc/{job.id}/retry",
            json={"consent_confirmed": True, "original_audio_rights_confirmed": True},
        )
        assert res.status_code == 202, res.text
        new_job_id = uuid.UUID(res.json()["job_id"])
        auths = db.scalars(
            select(VoiceModelAuthorization).where(VoiceModelAuthorization.conversion_job_id == new_job_id)
        ).all()
        assert len(auths) == 1
        assert auths[0].voice_rights_confirmed is True
        assert auths[0].source_audio_rights_confirmed is True
    finally:
        _cleanup()


def test_music_submit_requires_copyright_consent_and_records_provenance(monkeypatch):
    from types import SimpleNamespace
    from app.models.all_models import GenerationJob

    SessionLocal = _make_db()
    db = SessionLocal()
    user, admin, upload, vm = _seed(db)

    import app.api.v1.jobs as jobs_mod

    monkeypatch.setattr(jobs_mod, "_enforce_ai_provider_ready", lambda db, name: "mock")
    monkeypatch.setattr(jobs_mod, "enforce_studio_tool_policy", lambda db, tool: {"credit_cost": 10})
    monkeypatch.setattr(jobs_mod, "assert_studio_feature_accessible", lambda db, key, u: None)
    monkeypatch.setattr(
        jobs_mod,
        "select_music_engine",
        lambda *a, **k: SimpleNamespace(engine=SimpleNamespace(slug="ace-step-local")),
    )
    monkeypatch.setattr(jobs_mod, "debit_credits", lambda *a, **k: None)

    class _Queue:
        def enqueue_job(self, *a, **k):
            return {"enqueued": True, "job_id": "queued-music"}

    monkeypatch.setattr(jobs_mod, "_queue", lambda: _Queue())

    _override(db, user)
    try:
        client = TestClient(app)
        bad = client.post("/api/v1/jobs/music", json={"prompt": "Original Khmer ballad", "duration_seconds": 30})
        assert bad.status_code == 400
        assert "copyright consent" in bad.json()["detail"].lower()

        ok = client.post(
            "/api/v1/jobs/music",
            json={
                "prompt": "Original Khmer ballad",
                "duration_seconds": 30,
                "copyright_consent_confirmed": True,
            },
        )
        assert ok.status_code == 202, ok.text
        gen_job = db.get(GenerationJob, uuid.UUID(ok.json()["job_id"]))
        assert gen_job is not None
        prov = (gen_job.settings_json or {}).get("provenance") or {}
        assert prov.get("copyright_consent_confirmed") is True
        assert prov.get("engine_slug") == "ace-step-local"
        assert isinstance(prov.get("prompt_hash"), str) and len(prov["prompt_hash"]) == 64
        assert prov.get("consent_recorded_at")
    finally:
        _cleanup()


def test_admin_takedown_list_includes_claim_and_allows_non_protected_deactivation(monkeypatch):
    from app.models.all_models import AuditLog

    SessionLocal = _make_db()
    db = SessionLocal()
    user, admin, upload, protected_vm = _seed(db)

    custom_vm = VoiceModel(
        id=uuid.uuid4(),
        name="Custom Third-Party Voice",
        slug="custom-third-party-rvc",
        model_path="models/rvc/custom-voice.pth",
        license_type="user_uploaded",
        is_active=True,
    )
    db.add(custom_vm)
    db.flush()

    notice_protected = TakedownRequest(
        reporter_name="Alice",
        reporter_email="alice@example.com",
        target_type="voice_model",
        target_reference=PROTECTED_SLUG,
        target_voice_model_id=protected_vm.id,
        claim="Claim referencing protected voice model.",
        good_faith_confirmed=True,
        status="received",
    )
    notice_custom = TakedownRequest(
        reporter_name="Bob",
        reporter_email="bob@example.com",
        target_type="voice_model",
        target_reference=custom_vm.slug,
        target_voice_model_id=custom_vm.id,
        claim="Unauthorized custom voice model claim.",
        good_faith_confirmed=True,
        status="received",
    )
    db.add_all([notice_protected, notice_custom])
    db.commit()

    _override(db, admin)
    try:
        client = TestClient(app)
        listed = client.get("/api/v1/admin/copyright/takedowns")
        assert listed.status_code == 200
        by_id = {item["id"]: item for item in listed.json()["items"]}
        assert by_id[str(notice_protected.id)]["claim"] == "Claim referencing protected voice model."
        assert by_id[str(notice_protected.id)]["target_voice_is_protected"] is True
        assert by_id[str(notice_custom.id)]["target_voice_is_protected"] is False

        review = client.post(
            f"/api/v1/admin/copyright/takedowns/{notice_custom.id}/review",
            json={
                "status": "actioned",
                "review_notes": "Verified rights-holder notice.",
                "deactivate_voice_model_id": str(custom_vm.id),
            },
        )
        assert review.status_code == 200, review.text
        assert review.json()["action_taken"] == f"deactivated_voice_model:{custom_vm.slug}"
        db.refresh(custom_vm)
        db.refresh(protected_vm)
        assert custom_vm.is_active is False
        assert protected_vm.is_active is True

        audit = db.scalar(select(AuditLog).where(AuditLog.action == "copyright.takedown_review"))
        assert audit is not None
        assert audit.target_id == str(notice_custom.id)
    finally:
        _cleanup()


def test_customer_cannot_reach_admin_takedown_review(monkeypatch):
    SessionLocal = _make_db()
    db = SessionLocal()
    user, admin, upload, vm = _seed(db)

    notice = TakedownRequest(
        reporter_name="X",
        reporter_email="x@example.com",
        target_type="other",
        target_reference="n/a",
        claim="claim text long enough",
        good_faith_confirmed=True,
        status="received",
    )
    db.add(notice)
    db.commit()

    _override(db, user)
    app.dependency_overrides.pop(require_admin, None)
    try:
        client = TestClient(app)
        res = client.get("/api/v1/admin/copyright/takedowns")
        assert res.status_code == 403
    finally:
        _cleanup()


def test_internal_copyright_bridge_requires_internal_token_and_enforces_protected_voices(monkeypatch):
    from types import SimpleNamespace
    import app.api.v1.copyright as copyright_mod
    from app.models.all_models import AuditLog

    SessionLocal = _make_db()
    db = SessionLocal()
    user, admin, upload, protected_vm = _seed(db)

    notice = TakedownRequest(
        reporter_name="Bridge Reporter",
        reporter_email="bridge@example.com",
        target_type="voice_model",
        target_reference=PROTECTED_SLUG,
        target_voice_model_id=protected_vm.id,
        claim="Internal bridge test claim statement.",
        good_faith_confirmed=True,
        status="received",
    )
    db.add(notice)
    db.commit()

    def override_db():
        try:
            yield db
        finally:
            pass

    app.dependency_overrides[get_db] = override_db
    try:
        client = TestClient(app)

        # Unconfigured INTERNAL_SERVICE_TOKEN -> fails closed 503
        monkeypatch.setattr(copyright_mod, "get_settings", lambda: SimpleNamespace(INTERNAL_SERVICE_TOKEN=""))
        res_unconfigured = client.get("/api/v1/internal/copyright/takedowns")
        assert res_unconfigured.status_code == 503

        # Configured token -> missing or wrong token rejected 403
        monkeypatch.setattr(copyright_mod, "get_settings", lambda: SimpleNamespace(INTERNAL_SERVICE_TOKEN="bridge-secret-123"))
        assert client.get("/api/v1/internal/copyright/takedowns").status_code == 403
        assert client.get(
            "/api/v1/internal/copyright/takedowns",
            headers={"X-Internal-Token": "wrong-secret"},
        ).status_code == 403

        # Valid token -> list & detail succeed
        headers = {
            "X-Internal-Token": "bridge-secret-123",
            "X-Admin-Actor-Id": str(uuid.uuid4()),  # Separate Java Admin UUID not in Customer users table
            "X-Admin-Actor-Email": "rithratana@proton.me",
        }
        listed = client.get("/api/v1/internal/copyright/takedowns", headers=headers)
        assert listed.status_code == 200
        assert len(listed.json()["items"]) == 1

        detail = client.get(f"/api/v1/internal/copyright/takedowns/{notice.id}", headers=headers)
        assert detail.status_code == 200
        assert detail.json()["id"] == str(notice.id)
        assert detail.json()["target_voice_is_protected"] is True

        # Protected voice deactivation still hard-blocked 403 via internal bridge
        blocked = client.post(
            f"/api/v1/internal/copyright/takedowns/{notice.id}/review",
            headers=headers,
            json={"status": "actioned", "deactivate_voice_model_id": str(protected_vm.id)},
        )
        assert blocked.status_code == 403
        db.refresh(protected_vm)
        assert protected_vm.is_active is True

        # Non-destructive review succeeds and records Java Admin actor metadata in AuditLog
        reviewed = client.post(
            f"/api/v1/internal/copyright/takedowns/{notice.id}/review",
            headers=headers,
            json={"status": "rejected", "review_notes": "Protected voice cannot be removed."},
        )
        assert reviewed.status_code == 200
        assert reviewed.json()["status"] == "rejected"
        audit = db.scalar(select(AuditLog).where(AuditLog.target_id == str(notice.id)))
        assert audit is not None
        assert audit.details_json["admin_actor_email"] == "rithratana@proton.me"
    finally:
        _cleanup()
