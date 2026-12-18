from __future__ import annotations

from types import SimpleNamespace
from unittest.mock import Mock

from app.api.v1 import health


class _FakeQueue:
    healthy = True

    def is_healthy(self) -> bool:
        return self.healthy


class _FakeGpuManager:
    def health_check(self):
        return SimpleNamespace(provider="vastai", online=False, active_jobs=0)


def _stub_health_dependencies(monkeypatch, queue: _FakeQueue) -> None:
    monkeypatch.setattr(health, "JobQueueService", lambda: queue)
    monkeypatch.setattr(health, "get_gpu_manager", lambda db=None: _FakeGpuManager())


def test_readiness_reports_measured_database_and_redis_latency(monkeypatch):
    db = Mock()
    queue = _FakeQueue()
    _stub_health_dependencies(monkeypatch, queue)

    body = health.readiness(db)

    assert body["status"] == "ready"
    assert body["database"] is True
    assert body["redis"] is True
    assert isinstance(body["database_latency_ms"], (int, float))
    assert isinstance(body["redis_latency_ms"], (int, float))
    assert body["database_latency_ms"] >= 0
    assert body["redis_latency_ms"] >= 0
    db.execute.assert_called_once()


def test_readiness_reports_failed_database_and_redis_probes(monkeypatch):
    db = Mock()
    db.execute.side_effect = RuntimeError("database unavailable")
    queue = _FakeQueue()
    queue.healthy = False
    _stub_health_dependencies(monkeypatch, queue)

    body = health.readiness(db)

    assert body["status"] == "degraded"
    assert body["database"] is False
    assert body["redis"] is False
    assert body["database_latency_ms"] >= 0
    assert body["redis_latency_ms"] >= 0
