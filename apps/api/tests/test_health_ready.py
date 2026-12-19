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
from app.services.gpu_manager import RunPodPodAdapter, get_gpu_manager, resolve_gpu_runtime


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


def test_google_colab_direct_tunnel_never_calls_vast_ai():
    RunPodPodAdapter._readiness_cache.clear()
    tunnel_url = "https://colab-demo-worker.trycloudflare.com"
    settings = Settings(
        GPU_PROVIDER="google_colab",
        AI_MOCK_MODE=False,
        GPU_WORKER_URL=tunnel_url,
        GPU_WORKER_SHARED_SECRET="secret-never-exposed",
        VAST_API_KEY="stale-vast-key",
        VAST_INSTANCE_ID="musickh-gpu-worker-colab",
    )

    requested_urls: list[tuple[str, str]] = []

    class _RecordingClient:
        def __init__(self, **_kwargs) -> None:
            pass

        def __enter__(self):
            return self

        def __exit__(self, *_args) -> None:
            return None

        def get(self, url: str, **_kwargs) -> _FakeResponse:
            requested_urls.append(("GET", url))
            assert "vast.ai" not in url, f"Unexpected Vast.ai GET: {url}"
            assert "runpod.io" not in url, f"Unexpected RunPod GET: {url}"
            if url.endswith("/health"):
                return _FakeResponse(200, {"status": "ok", "active_jobs": 0, "pod_id": "musickh-gpu-worker-colab"})
            return _FakeResponse(200, {"ready": True})

        def put(self, url: str, **_kwargs) -> _FakeResponse:
            requested_urls.append(("PUT", url))
            raise AssertionError(f"Direct tunnel must never issue PUT: {url}")

        def post(self, url: str, **_kwargs) -> _FakeResponse:
            requested_urls.append(("POST", url))
            raise AssertionError(f"Direct tunnel must never issue POST: {url}")

    with (
        patch(
            "app.services.integrations_vault.resolve_integration_runtime_safe",
            return_value={
                "configured": True,
                "source": "dashboard",
                "values": {
                    "provider": "google_colab",
                    "worker_url": tunnel_url,
                    "pod_template_id": "musickh-gpu-worker-colab",
                    "api_key": "stale-vast-key",
                },
            },
        ),
        patch("app.services.gpu_manager.httpx.Client", _RecordingClient),
    ):
        manager = get_gpu_manager(settings=settings)
        assert isinstance(manager, RunPodPodAdapter)
        ready = manager.ensure_worker_ready()
        assert ready.online is True
        assert ready.provider == "google_colab"
        assert ready.worker_url == tunnel_url
        assert manager.shutdown_if_idle(idle_seconds=0) is False

    assert ("GET", f"{tunnel_url}/health") in requested_urls
    assert all("vast.ai" not in u for _, u in requested_urls)


def test_trycloudflare_url_overrides_stale_vast_provider_and_never_calls_vast_ai():
    RunPodPodAdapter._readiness_cache.clear()
    tunnel_url = "https://stale-vast-colab.trycloudflare.com"
    settings = Settings(
        GPU_PROVIDER="vast_ai",
        AI_MOCK_MODE=False,
        GPU_WORKER_URL=tunnel_url,
        VAST_API_KEY="stale-vast-key",
        VAST_INSTANCE_ID="musickh-gpu-worker-colab",
    )

    with patch(
        "app.services.integrations_vault.resolve_integration_runtime_safe",
        return_value={
            "configured": True,
            "source": "dashboard",
            "values": {
                "provider": "vast_ai",
                "worker_url": tunnel_url,
                "pod_template_id": "musickh-gpu-worker-colab",
                "api_key": "stale-vast-key",
            },
        },
    ):
        rt = resolve_gpu_runtime(settings=settings)
        assert rt["provider"] == "colab"

        adapter = RunPodPodAdapter(settings=settings, runtime_override=rt)
        with (
            patch("app.services.gpu_manager.time.sleep", return_value=None),
            patch(
                "app.services.gpu_manager.httpx.Client",
                return_value=_FakeHttpxClient(_FakeResponse(503, {"status": "booting"})),
            ),
        ):
            try:
                adapter.ensure_worker_ready()
                raise AssertionError("Expected RuntimeError when direct tunnel is offline")
            except RuntimeError as exc:
                assert "Direct tunnel GPU worker" in str(exc)
                assert "vast.ai" not in str(exc).lower()


def test_direct_providers_all_bypass_vast_ai():
    for provider in ("local_mac_mps", "direct_tunnel", "google_colab", "kaggle_gpu", "self_hosted", "custom"):
        RunPodPodAdapter._readiness_cache.clear()
        url = f"https://{provider.replace('_', '-')}.example.com"
        settings = Settings(
            GPU_PROVIDER=provider,
            AI_MOCK_MODE=False,
            GPU_WORKER_URL=url,
            VAST_API_KEY="stale-vast-key",
            VAST_INSTANCE_ID="12345678",
        )
        seen_urls: list[str] = []

        class _NoVastClient:
            def __init__(self, **_kwargs) -> None:
                pass

            def __enter__(self):
                return self

            def __exit__(self, *_args) -> None:
                return None

            def get(self, target_url: str, **_kwargs) -> _FakeResponse:
                seen_urls.append(target_url)
                assert "vast.ai" not in target_url, f"Provider {provider} must never call Vast.ai: {target_url}"
                assert "runpod.io" not in target_url, f"Provider {provider} must never call RunPod: {target_url}"
                return _FakeResponse(200, {"status": "ok", "active_jobs": 0, "pod_id": f"{provider}-node"})

            def put(self, target_url: str, **_kwargs):
                raise AssertionError(f"Provider {provider} must never PUT {target_url}")

            def post(self, target_url: str, **_kwargs):
                raise AssertionError(f"Provider {provider} must never POST {target_url}")

        with (
            patch(
                "app.services.integrations_vault.resolve_integration_runtime_safe",
                return_value={
                    "configured": True,
                    "source": "dashboard",
                    "values": {"provider": provider, "worker_url": url},
                },
            ),
            patch("app.services.gpu_manager.httpx.Client", _NoVastClient),
        ):
            manager = get_gpu_manager(settings=settings)
            assert isinstance(manager, RunPodPodAdapter)
            status = manager.ensure_worker_ready()
            assert status.online is True
            assert status.provider == provider
            assert manager.shutdown_if_idle(idle_seconds=0) is False
        assert f"{url}/health" in seen_urls
