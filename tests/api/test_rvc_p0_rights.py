"""P0 tests for /jobs/rvc zero-shot model selection, protected heritage rejection, ownership, and audit logging."""

from __future__ import annotations

import sys
import unittest
import uuid
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

ROOT_DIR = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT_DIR))
sys.path.insert(0, str(ROOT_DIR / "apps" / "api"))

from app.api.v1.jobs import _create_rvc_job_impl
from app.db.session import Base
from app.models.all_models import (
    AuditLog,
    ConversionJob,
    Credit,
    UploadedFile,
    User,
    VoiceModel,
    VoiceModelAuthorization,
)
from app.schemas.common import RVCConvertRequest


class RvcP0RightsTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(self.engine)
        SessionLocal = sessionmaker(bind=self.engine)
        self.db = SessionLocal()

        self.user = User(
            id=uuid.uuid4(),
            email="singer@example.com",
            password_hash="hashed",
            role="user",
            is_active=True,
            is_verified=True,
        )
        self.other_user = User(
            id=uuid.uuid4(),
            email="other@example.com",
            password_hash="hashed",
            role="user",
            is_active=True,
            is_verified=True,
        )
        self.db.add_all([self.user, self.other_user])
        self.db.flush()
        self.db.add(Credit(user_id=self.user.id, balance=100, lifetime_earned=100, lifetime_spent=0))

        self.src_file = UploadedFile(
            id=uuid.uuid4(),
            user_id=self.user.id,
            original_filename="song.wav",
            storage_key=f"uploads/{self.user.id}/song.wav",
            mime_type="audio/wav",
            size_bytes=1024,
            duration_seconds=30.0,
            kind="audio",
        )
        self.ref_file = UploadedFile(
            id=uuid.uuid4(),
            user_id=self.user.id,
            original_filename="ref.wav",
            storage_key=f"uploads/{self.user.id}/ref.wav",
            mime_type="audio/wav",
            size_bytes=1024,
            duration_seconds=20.0,
            kind="audio",
        )
        self.other_ref = UploadedFile(
            id=uuid.uuid4(),
            user_id=self.other_user.id,
            original_filename="other_ref.wav",
            storage_key=f"uploads/{self.other_user.id}/ref.wav",
            mime_type="audio/wav",
            size_bytes=1024,
            duration_seconds=20.0,
            kind="audio",
        )
        self.db.add_all([self.src_file, self.ref_file, self.other_ref])

        self.protected_vm = VoiceModel(
            id=uuid.uuid4(),
            name="Sinn Sisamouth",
            slug="sinn-sisamouth",
            model_type="rvc_v2",
            license_type="protected_heritage",
            supports_reference_audio=True,
            capabilities_json={"protected_heritage": True, "commercial_use_allowed": False},
            model_path="models/rvc/sinn.pth",
            is_active=True,
        )
        self.non_ref_vm = VoiceModel(
            id=uuid.uuid4(),
            name="Fixed RVC",
            slug="fixed-rvc",
            model_type="rvc_v2",
            license_type="authorized_original",
            supports_reference_audio=False,
            capabilities_json={"commercial_use_allowed": True},
            model_path="models/rvc/fixed.pth",
            is_active=True,
        )
        self.ref_vm = VoiceModel(
            id=uuid.uuid4(),
            name="SoulX Studio Reference",
            slug="soulx-studio-ref",
            model_type="svc",
            license_type="authorized_original",
            supports_reference_audio=True,
            capabilities_json={"engine": "soulx-singer-svc", "commercial_use_allowed": True},
            model_path="models/soulx/model-svc.pt",
            is_active=True,
        )
        self.db.add_all([self.protected_vm, self.non_ref_vm, self.ref_vm])
        self.db.commit()

    def tearDown(self):
        self.db.close()

    def _call_impl(self, body: RVCConvertRequest):
        with patch("apps.api.app.api.v1.jobs._enforce_tool_enabled"), \
             patch("apps.api.app.api.v1.jobs.enforce_studio_tool_policy"), \
             patch("apps.api.app.api.v1.jobs._enforce_ai_provider_ready", return_value="mock"):
            return _create_rvc_job_impl(body, user=self.user, db=self.db, client_ip="127.0.0.1")

    def test_zero_shot_selects_only_authorized_reference_model_and_persists_ref(self):
        res = self._call_impl(
            RVCConvertRequest(
                source_file_id=self.src_file.id,
                reference_file_id=self.ref_file.id,
                consent_confirmed=True,
                commercial_use_requested=True,
            )
        )
        job = self.db.get(ConversionJob, uuid.UUID(res["job_id"]))
        self.assertIsNotNone(job)
        self.assertEqual(job.voice_model_id, self.ref_vm.id)
        self.assertEqual(job.reference_file_id, self.ref_file.id)
        self.assertTrue(job.voice_authorization_confirmed)
        self.assertTrue(job.original_audio_rights_confirmed)

        auth = self.db.scalar(select(VoiceModelAuthorization).where(VoiceModelAuthorization.conversion_job_id == job.id))
        self.assertIsNotNone(auth)
        audit = self.db.scalar(select(AuditLog).where(AuditLog.target_id == str(job.id)))
        self.assertIsNotNone(audit)
        self.assertEqual(audit.action, "jobs.rvc.create")

    def test_rejects_protected_heritage_model_on_zero_shot_and_commercial(self):
        with self.assertRaises(HTTPException) as ctx1:
            self._call_impl(
                RVCConvertRequest(
                    source_file_id=self.src_file.id,
                    voice_model_id=self.protected_vm.id,
                    reference_file_id=self.ref_file.id,
                    consent_confirmed=True,
                )
            )
        self.assertEqual(ctx1.exception.status_code, 403)

        with self.assertRaises(HTTPException) as ctx2:
            self._call_impl(
                RVCConvertRequest(
                    source_file_id=self.src_file.id,
                    voice_model_id=self.protected_vm.id,
                    consent_confirmed=True,
                    commercial_use_requested=True,
                )
            )
        self.assertEqual(ctx2.exception.status_code, 403)

    def test_rejects_other_users_reference_file(self):
        with self.assertRaises(HTTPException) as ctx:
            self._call_impl(
                RVCConvertRequest(
                    source_file_id=self.src_file.id,
                    reference_file_id=self.other_ref.id,
                    consent_confirmed=True,
                )
            )
        self.assertEqual(ctx.exception.status_code, 404)


if __name__ == "__main__":
    unittest.main()
