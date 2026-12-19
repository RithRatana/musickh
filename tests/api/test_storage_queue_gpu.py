import sys
import tempfile
import unittest
from urllib.parse import parse_qs, urlparse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "apps" / "api"))

from app.core.config import Settings
from app.services.gpu_manager import MockGPUAdapter, RunPodPodAdapter
from app.services.queue import JobQueueService
from app.services.storage import LocalStorageAdapter, StorageNotConfiguredError, get_storage_adapter


class StorageQueueGpuTests(unittest.TestCase):
    def test_local_storage_and_signed_urls(self):
        with tempfile.TemporaryDirectory() as tmp:
            storage = LocalStorageAdapter(tmp, "test-signing-secret")
            storage.put_bytes("uploads/u1/test.wav", b"RIFF0000WAVE", "audio/wav")
            self.assertTrue(storage.exists("uploads/u1/test.wav"))
            self.assertEqual(storage.get_bytes("uploads/u1/test.wav"), b"RIFF0000WAVE")

            url = storage.create_signed_download_url("uploads/u1/test.wav", expires_seconds=60)
            self.assertIn("sig=", url)
            query = parse_qs(urlparse(url).query)
            sig = query["sig"][0]
            expires = int(query["expires"][0])
            self.assertTrue(storage.verify_local_signature("uploads/u1/test.wav", expires, sig))
            self.assertFalse(storage.verify_local_signature("uploads/u1/other.wav", expires, sig))

            encoded_name_url = storage.create_signed_download_url(
                "uploads/u1/test.wav", expires_seconds=60, filename="song & cover.wav"
            )
            self.assertEqual(parse_qs(urlparse(encoded_name_url).query)["filename"][0], "song & cover.wav")

            with self.assertRaises(ValueError):
                storage.get_bytes("../../etc/passwd")

            self.assertTrue(storage.delete("uploads/u1/test.wav"))

    def test_queue_idempotency_and_cancellation(self):
        q = JobQueueService(redis_url="redis://127.0.0.1:63999/0")  # uses in-memory fallback
        r1 = q.enqueue_job("music", "fn", "job-1", {"a": 1}, "idem-abc")
        r2 = q.enqueue_job("music", "fn", "job-1", {"a": 1}, "idem-abc")
        self.assertTrue(r1["enqueued"])
        self.assertFalse(r2["enqueued"])
        self.assertTrue(r2["duplicate"])

        q.cancel_job("music", "job-1")
        self.assertTrue(q.is_cancelled("job-1"))

    def test_gpu_manager_mock_and_spending_limit(self):
        cfg = Settings(AI_MOCK_MODE=True, GPU_PROVIDER="mock", GPU_DAILY_SPEND_LIMIT_USD=10.0)
        mock_gpu = MockGPUAdapter(cfg)
        st = mock_gpu.ensure_worker_ready()
        self.assertTrue(st.online)
        self.assertEqual(st.provider, "mock")

        rp = RunPodPodAdapter(cfg)
        rp._daily_spend_usd = 10.0
        with self.assertRaises(RuntimeError):
            rp.ensure_worker_ready()

    def test_customer_vault_save_returns_row_evidence_without_plaintext(self):
        from sqlalchemy import create_engine
        from sqlalchemy.orm import Session

        from app.models.all_models import SystemSetting
        from app.services.integrations_vault import save_integration_vault

        engine = create_engine("sqlite:///:memory:", future=True)
        SystemSetting.__table__.create(engine)
        with Session(engine) as db:
            result = save_integration_vault(
                db,
                "cloudflare_r2",
                enabled=True,
                public_fields={
                    "account_id": "audit-account",
                    "bucket_name": "audit-bucket",
                    "public_url": "",
                    "access_key_id": "audit-access",
                },
                secret_fields={"secret_access_key": "audit-secret"},
                actor_email="audit@local",
            )
            db.commit()

        self.assertTrue(result["configured"])
        self.assertEqual(result["source"], "dashboard")
        self.assertEqual(result["vault_key"], "vault_integration:cloudflare_r2")
        self.assertEqual(result["customer_vault_row"], "present")
        self.assertNotIn("audit-secret", str(result))

    def test_r2_test_endpoint_uses_customer_vault_not_payload_override(self):
        from unittest.mock import patch

        from app.api.v1.admin_console_extended import bridge_test_r2

        class FakePaginator:
            def paginate(self, **kwargs):
                self.kwargs = kwargs
                return [{"Contents": [{"Key": "models/rvc/weights/a.pth", "Size": 1024}]}]

        class FakeClient:
            def __init__(self):
                self.paginator = FakePaginator()

            def get_paginator(self, name):
                self.assert_name = name
                return self.paginator

        fake_runtime = {
            "configured": True,
            "source": "dashboard",
            "values": {
                "account_id": "vault-account",
                "bucket_name": "vault-bucket",
                "access_key_id": "vault-access",
                "secret_access_key": "vault-secret",
            },
        }

        with (
            patch("app.api.v1.admin_console_extended.resolve_integration_runtime", return_value=fake_runtime),
            patch("boto3.client", return_value=FakeClient()),
        ):
            result = bridge_test_r2(
                payload={
                    "account_id": "payload-account",
                    "bucket_name": "payload-bucket",
                    "access_key_id": "payload-access",
                    "secret_access_key": "payload-secret",
                },
                admin=None,
                db=object(),
            )

        self.assertTrue(result["connected"])
        self.assertEqual(result["objects"][0]["key"], "models/rvc/weights/a.pth")

    def test_r2_configuration_fails_closed_and_rejects_unsafe_keys(self):
        from unittest.mock import patch

        cfg = Settings(STORAGE_BACKEND="r2", R2_ACCOUNT_ID="", R2_ACCESS_KEY_ID="", R2_SECRET_ACCESS_KEY="")
        with patch(
            "app.services.integrations_vault.resolve_integration_runtime_safe",
            return_value={"configured": False, "source": "not_configured", "values": {}},
        ):
            with self.assertRaises(StorageNotConfiguredError):
                get_storage_adapter(cfg)
        with tempfile.TemporaryDirectory() as tmp:
            storage = LocalStorageAdapter(tmp, "test-signing-secret")
            with self.assertRaises(ValueError):
                storage.put_bytes("../escape.wav", b"bad", "audio/wav")

    def test_direct_tunnel_ensure_worker_ready_populates_ace_step_and_gpu_checks(self):
        from unittest.mock import patch

        class FakeResponse:
            def __init__(self, status_code: int, payload: dict):
                self.status_code = status_code
                self._payload = payload

            def json(self):
                return self._payload

        class FakeClient:
            def __init__(self, *args, **kwargs):
                pass

            def __enter__(self):
                return self

            def __exit__(self, *args):
                return False

            def get(self, url: str, **kwargs):
                if url.endswith("/health"):
                    return FakeResponse(200, {"status": "ok", "active_jobs": 0, "pod_id": "vast-3090"})
                if url.endswith("/ready"):
                    return FakeResponse(
                        200,
                        {
                            "ready": True,
                            "checks": {
                                "gpu_name": "NVIDIA GeForce RTX 3090",
                                "vram_total_mb": 24576,
                                "demucs_ready": True,
                                "rvc_ready": True,
                                "ace_step_ready": True,
                                "bs_roformer_ready": False,
                            },
                        },
                    )
                raise AssertionError(f"Unexpected URL: {url}")

        cfg = Settings(
            AI_MOCK_MODE=False,
            GPU_PROVIDER="vast_ai",
            GPU_WORKER_URL="https://flu-reporting-benefit-smart.trycloudflare.com",
        )
        adapter = RunPodPodAdapter(cfg)
        adapter._readiness_cache.clear()
        with (
            patch("app.services.gpu_manager.httpx.Client", FakeClient),
            patch.object(adapter, "_touch_activity_ts", return_value=None),
        ):
            status = adapter.ensure_worker_ready()

        self.assertTrue(status.online)
        checks = status.details["ready"]["checks"]
        self.assertTrue(checks["ace_step_ready"])
        self.assertTrue(checks["rvc_ready"])
        self.assertTrue(checks["demucs_ready"])
        self.assertEqual(checks["gpu_name"], "NVIDIA GeForce RTX 3090")

        # Lightweight probe should also surface ready checks and cache them
        adapter._readiness_cache.clear()
        with patch("app.services.gpu_manager.httpx.Client", FakeClient):
            lw = adapter.health_check(lightweight=True)
        self.assertTrue(lw.online)
        self.assertEqual(lw.details["ready"]["checks"]["gpu_name"], "NVIDIA GeForce RTX 3090")
        self.assertTrue(lw.details["ready"]["checks"]["ace_step_ready"])

        # MockGPUAdapter must accept lightweight=True without TypeError
        mock_status = MockGPUAdapter(cfg).health_check(lightweight=True)
        self.assertTrue(mock_status.online)


if __name__ == "__main__":
    unittest.main()
