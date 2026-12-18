from __future__ import annotations

import json
import os
import sys
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

os.environ.setdefault("PYTHON_DATABASE_URL", "sqlite:///./test_health_ready.db")

API_ROOT = Path(__file__).resolve().parents[1]
if str(API_ROOT) not in sys.path:
    sys.path.insert(0, str(API_ROOT))

from app.api.v1.health import readiness
from app.core.config import Settings
from app.services.gpu_manager import RunPodPodAdapter, resolve_gpu_runtime


class _FakeResponse:
    def __init__(self, status_code: int, payload: dict) -> None:
        self.status_code = status_code
        self._payload = payload

    def json(self) -> dict:
        return self._payload


class _FakeHttpxClient:
    def __init__(self, response: _FakeResponse | Exception, **_kwargs) -> None:
        self._response = response

    def __enter__(self):
        return self

    def __exit__(self, *_args) -> None:
        return None

    def get(self, url: str) -> _FakeResponse:
        if isinstance(self._response, Exception):
            raise self._response
        return self._response


def test_health_ready_reports_runpod_pod_online_without_leaking_secrets():
    RunPodPodAdapter._readiness_cache.clear()
    settings = Settings(
        GPU_PROVIDER="runpod_pod",
        AI_MOCK_MODE=False,
        GPU_WORKER_URL="https://gpu-pod.example.com",
        GPU_WORKER_SHARED_SECRET="super-secret-value-123",
    )
    fake_db = MagicMock()
    fake_queue = SimpleNamespace(is_healthy=lambda: True)
    fake_resp = _FakeResponse(200, {"status": "ok", "active_jobs": 1, "pod_id": "gpu-pod"})

    with (
        patch("app.api.v1.health.JobQueueService", return_value=fake_queue),
        patch("app.services.gpu_manager.get_settings", return_value=settings),
        patch("app.services.integrations_vault.resolve_integration_runtime_safe", return_value={"configured": False, "source": "not_configured", "values": {}}),
        patch("app.services.gpu_manager.httpx.Client", return_value=_FakeHttpxClient(fake_resp)),
    ):
        body = readiness(db=fake_db)

    assert body["status"] == "ready"
    assert body["gpu_worker"] == {
        "provider": "runpod_pod",
        "online": True,
        "active_jobs": 1,
    }
    assert "super-secret-value-123" not in json.dumps(body)


def test_resolve_gpu_runtime_detects_colab_for_trycloudflare_and_never_defaults_to_vast():
    settings = Settings(
        GPU_PROVIDER="runpod_pod",
        AI_MOCK_MODE=False,
        GPU_WORKER_URL="https://demo-tunnel.trycloudflare.com",
    )
    with patch(
        "app.services.integrations_vault.resolve_integration_runtime_safe",
        return_value={
            "configured": True,
            "source": "dashboard",
            "values": {"worker_url": "https://demo-tunnel.trycloudflare.com"},
        },
    ):
        rt = resolve_gpu_runtime(settings=settings)
    assert rt["provider"] == "colab"

    with patch(
        "app.services.integrations_vault.resolve_integration_runtime_safe",
        return_value={
            "configured": True,
            "source": "dashboard",
            "values": {"worker_url": "https://custom-gpu.example.com"},
        },
    ):
        rt2 = resolve_gpu_runtime(settings=settings)
    assert rt2["provider"] == "runpod_pod"


def test_lightweight_health_probe_marks_offline_on_http_error():
    RunPodPodAdapter._readiness_cache.clear()
    settings = Settings(
        GPU_PROVIDER="runpod_pod",
        AI_MOCK_MODE=False,
        GPU_WORKER_URL="https://offline-gpu.example.com",
    )
    adapter = RunPodPodAdapter(settings)
    with patch(
        "app.services.gpu_manager.httpx.Client",
        return_value=_FakeHttpxClient(_FakeResponse(503, {"status": "error"})),
    ):
        status = adapter.health_check(lightweight=True)
    assert status.online is False
    assert status.active_jobs == 0
