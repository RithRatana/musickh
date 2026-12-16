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


if __name__ == "__main__":
    unittest.main()
