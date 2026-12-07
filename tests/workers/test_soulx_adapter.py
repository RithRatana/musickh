"""Safe SoulX adapter/worker contract tests; no model or GPU is required."""

from __future__ import annotations

import unittest
from pathlib import Path

class SoulXAdapterTests(unittest.TestCase):
    def test_adapter_has_fail_closed_reference_guard(self):
        adapter_source = (
            Path(__file__).resolve().parents[2] / "apps" / "workers" / "soulx" / "soulx_adapter.py"
        ).read_text(encoding="utf-8")
        self.assertIn("requires an authorized reference voice file", adapter_source)
        self.assertIn("/infer/soulx-svc", adapter_source)

    def test_authenticated_soulx_route_is_registered(self):
        worker_source = Path(__file__).resolve().parents[2] / "apps" / "workers" / "gpu_server.py"
        self.assertIn('@app.post("/infer/soulx-svc")', worker_source.read_text(encoding="utf-8"))

    def test_model_dir_is_shared_by_worker_and_download_script(self):
        root = Path(__file__).resolve().parents[2]
        worker_source = (root / "apps" / "workers" / "gpu_server.py").read_text(encoding="utf-8")
        download_source = (root / "scripts" / "download_soulx_assets.sh").read_text(encoding="utf-8")
        self.assertIn('SOULX_MODEL_DIR", "storage/models/soulx-singer"', worker_source)
        self.assertIn('configured_dir="${SOULX_MODEL_DIR:-storage/models/soulx-singer}"', download_source)
        self.assertIn("model-svc.pt", download_source)
        self.assertIn("rmvpe/rmvpe.pt", download_source)


if __name__ == "__main__":
    unittest.main()
