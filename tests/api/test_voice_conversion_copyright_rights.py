"""Tests for Voice Conversion Copyright & Rights Protection (Recording/Composition/Lyrics,
SHA-256 provenance, risk screening, Rights Certificate, and Admin takedown status).
"""

from __future__ import annotations

import hashlib
import uuid
from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.v1.deps import get_current_user, require_admin, require_approved_user, verify_csrf
from app.db.session import Base, get_db
from app.main import app
from app.models.all_models import (
    AuditLog,
    ConversionJob,
    Credit,
    TakedownRequest,
    UploadedFile,
    User,
    VoiceModel,
    VoiceModelAuthorization,
)


def _make_db():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    return sessionmaker(autocommit=False, autoflush=False, bind=engine)


def _seed(db, tmp_path: Path, filename: str = "original_demo.wav", evidence_ref: str | None = None):
    user = User(id=uuid.uuid4(), email="vc-rights@example.com", password_hash="x", role="user", is_active=True, approval_status="APPROVED")
    other = User(id=uuid.uuid4(), email="other-rights@example.com", password_hash="x", role="user", is_active=True, approval_status="APPROVED")
    admin = User(id=uuid.uuid4(), email="admin-rights@example.com", password_hash="x", role="admin", is_active=True)
    db.add_all([user, other, admin])
    db.flush()
    db.add(Credit(user_id=user.id, balance=100))

    raw_audio = b"RIFF0000WAVEfmt synthetic-authorized-audio-bytes"
    audio_file = tmp_path / filename
    audio_file.write_bytes(raw_audio)
    expected_sha256 = hashlib.sha256(raw_audio).hexdigest()

    upload = UploadedFile(
        id=uuid.uuid4(),
        user_id=user.id,
        storage_key=f"uploads/{filename}",
        original_filename=filename,
        mime_type="audio/wav",
        size_bytes=len(raw_audio),
        duration_seconds=12.0,
        kind="audio",
    )
    caps = {"model_version": "rvc-v2.1-test"}
    if evidence_ref:
        caps["rights_evidence_ref"] = evidence_ref
    vm = VoiceModel(
        id=uuid.uuid4(),
        name="Authorized Test Voice",
        slug=f"authorized-test-voice-{uuid.uuid4().hex[:6]}",
        model_path="models/rvc/test-voice.pth",
        license_type="authorized_original",
        owner_name="Test Rights Holder",
        capabilities_json=caps,
        is_active=True,
    )
    db.add_all([upload, vm])
    db.commit()
    return user, other, admin, upload, vm, audio_file, expected_sha256


class _StubStorage:
    def __init__(self, path: Path):
        self._path = path

    def get_local_path(self, key: str) -> Path:
        return self._path

    def create_signed_download_url(self, key: str, filename: str | None = None) -> str:
        return f"/signed/{key}"


class _StubQueue:
    def enqueue_job(self, queue_name, func, job_id, payload, idem_key, queue_job_id=None):
        return {"enqueued": True, "durable": True, "duplicate": False, "rq_job_id": queue_job_id or f"rvc_{job_id}"}


def _override(db, user):
    def override_db():
        try:
            yield db
        finally:
            pass

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[verify_csrf] = lambda: None
    app.dependency_overrides[get_current_user] = lambda: user
    app.dependency_overrides[require_approved_user] = lambda: user
    app.dependency_overrides[require_admin] = lambda: user


def _cleanup():
    app.dependency_overrides.clear()


def test_granular_recording_composition_lyrics_rights_required(monkeypatch, tmp_path: Path):
    import app.api.v1.song_conversion as sc_mod

    db = _make_db()()
    user, _, _, upload, vm, audio_file, _ = _seed(db, tmp_path)
    monkeypatch.setattr(sc_mod, "enforce_studio_tool_policy", lambda *_a, **_k: None)
    monkeypatch.setattr(sc_mod, "_require_voice_conversion_services", lambda *_a, **_k: None)
    monkeypatch.setattr(sc_mod, "get_storage_adapter", lambda *_a, **_k: _StubStorage(audio_file))

    _override(db, user)
    try:
        client = TestClient(app)
        res = client.post(
            "/api/v1/song-conversion/jobs",
            json={
                "source_file_id": str(upload.id),
                "voice_model_id": str(vm.id),
                "voice_authorization_confirmed": True,
                "recording_rights_confirmed": True,
                "composition_rights_confirmed": True,
                "lyrics_rights_confirmed": False,
            },
        )
        assert res.status_code == 400
        assert "recording, composition, and lyrics" in res.json()["detail"].lower()
        assert db.scalar(select(Credit.balance).where(Credit.user_id == user.id)) == 100
    finally:
        _cleanup()


def test_actioned_takedown_blocks_conversion_before_debit(monkeypatch, tmp_path: Path):
    import app.api.v1.song_conversion as sc_mod

    db = _make_db()()
    user, _, _, upload, vm, audio_file, _ = _seed(db, tmp_path)
    db.add(
        TakedownRequest(
            reporter_name="Rights Owner",
            reporter_email="owner@example.com",
            target_type="voice_model",
            target_reference=vm.slug,
            target_voice_model_id=vm.id,
            claim="Actioned takedown test claim.",
            good_faith_confirmed=True,
            status="actioned",
        )
    )
    db.commit()

    monkeypatch.setattr(sc_mod, "enforce_studio_tool_policy", lambda *_a, **_k: None)
    monkeypatch.setattr(sc_mod, "_require_voice_conversion_services", lambda *_a, **_k: None)
    monkeypatch.setattr(sc_mod, "get_storage_adapter", lambda *_a, **_k: _StubStorage(audio_file))

    _override(db, user)
    try:
        client = TestClient(app)
        res = client.post(
            "/api/v1/song-conversion/jobs",
            json={
                "source_file_id": str(upload.id),
                "voice_model_id": str(vm.id),
                "voice_authorization_confirmed": True,
                "recording_rights_confirmed": True,
                "composition_rights_confirmed": True,
                "lyrics_rights_confirmed": True,
            },
        )
        assert res.status_code == 403
        assert "takedown" in res.json()["detail"].lower()
        assert db.scalar(select(Credit.balance).where(Credit.user_id == user.id)) == 100
    finally:
        _cleanup()


def test_rights_provenance_sha256_screening_certificate_and_admin_visibility(monkeypatch, tmp_path: Path):
    import app.api.v1.song_conversion as sc_mod

    db = _make_db()()
    user, other, admin, upload, vm, audio_file, expected_sha256 = _seed(
        db,
        tmp_path,
        filename="Artist - Hit Song (Official Audio).wav",
        evidence_ref=None,
    )

    monkeypatch.setattr(sc_mod, "enforce_studio_tool_policy", lambda *_a, **_k: None)
    monkeypatch.setattr(sc_mod, "_require_voice_conversion_services", lambda *_a, **_k: None)
    monkeypatch.setattr(sc_mod, "get_storage_adapter", lambda *_a, **_k: _StubStorage(audio_file))
    monkeypatch.setattr(sc_mod, "JobQueueService", lambda: _StubQueue())

    _override(db, user)
    try:
        client = TestClient(app)
        res = client.post(
            "/api/v1/song-conversion/jobs",
            json={
                "source_file_id": str(upload.id),
                "voice_model_id": str(vm.id),
                "voice_authorization_confirmed": True,
                "recording_rights_confirmed": True,
                "composition_rights_confirmed": True,
                "lyrics_rights_confirmed": True,
            },
        )
        assert res.status_code == 202, res.text
        job_id = res.json()["job_id"]

        # Job History exposes copyright_status and rights_certificate_url
        hist = client.get("/api/v1/song-conversion/jobs").json()["items"]
        assert hist[0]["id"] == job_id
        assert hist[0]["copyright_status"] == "pending_review"
        assert "official_release_label" in hist[0]["copyright_screening"]["flags"]
        assert "voice_model_evidence_unverified" in hist[0]["copyright_screening"]["flags"]

        # Rights Certificate returns SHA-256, model version, attestations, and NEVER certifies copyright-free
        cert_res = client.get(f"/api/v1/song-conversion/jobs/{job_id}/rights-certificate")
        assert cert_res.status_code == 200
        cert = cert_res.json()
        assert cert["job_id"] == job_id
        assert cert["is_copyright_free_certified"] is False
        assert cert["copyright_status"] == "pending_review"
        assert cert["source_audio"]["sha256"] == expected_sha256
        assert cert["voice_model"]["id"] == str(vm.id)
        assert cert["voice_model"]["model_version"] == "rvc-v2.1-test"
        assert cert["attestation"]["recording_rights_confirmed"] is True
        assert cert["attestation"]["composition_rights_confirmed"] is True
        assert cert["attestation"]["lyrics_rights_confirmed"] is True
        assert "not certify" in cert["disclaimer"].lower()

        # Authorization & AuditLog persisted
        auth = db.scalar(select(VoiceModelAuthorization).where(VoiceModelAuthorization.conversion_job_id == uuid.UUID(job_id)))
        assert auth is not None
        audit = db.scalar(select(AuditLog).where(AuditLog.target_id == job_id, AuditLog.action == "song_conversion.create"))
        assert audit is not None
        assert audit.details_json["source_sha256"] == expected_sha256
        assert audit.details_json["copyright_status"] == "pending_review"

        # Another user cannot read someone else's Rights Certificate
        _override(db, other)
        assert client.get(f"/api/v1/song-conversion/jobs/{job_id}/rights-certificate").status_code == 404

        # Admin Takedown review shows target_job_copyright_status for job takedowns
        db.add(
            TakedownRequest(
                reporter_name="Label Compliance",
                reporter_email="legal@label.example",
                target_type="job",
                target_reference=job_id,
                claim="Checking copyright status on converted job.",
                good_faith_confirmed=True,
                status="received",
            )
        )
        db.commit()
        _override(db, admin)
        takedowns = client.get("/api/v1/admin/copyright/takedowns").json()["items"]
        assert takedowns[0]["target_job_copyright_status"] == "pending_review"
    finally:
        _cleanup()
