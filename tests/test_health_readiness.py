from types import SimpleNamespace

from fastapi.responses import JSONResponse

from app.api.v1 import health


class FakeDB:
    def __init__(self, fail=False):
        self.fail = fail
        self.rolled_back = False

    def execute(self, _query):
        if self.fail:
            raise RuntimeError("database unavailable")
        return True

    def rollback(self):
        self.rolled_back = True


def _patch_dependencies(monkeypatch, *, redis_ok=True, gpu_online=False):
    monkeypatch.setattr(
        health, "get_settings",
        lambda: SimpleNamespace(APP_NAME="test-api", APP_ENV="test", AI_MOCK_MODE=False, GPU_PROVIDER="remote"),
    )
    monkeypatch.setattr(
        health, "JobQueueService",
        lambda: SimpleNamespace(is_healthy=lambda: redis_ok),
    )
    monkeypatch.setattr(
        health, "get_gpu_manager",
        lambda db: SimpleNamespace(
            health_check=lambda: SimpleNamespace(provider="remote", online=gpu_online, active_jobs=0)
        ),
    )


def test_readiness_returns_503_when_database_is_unavailable(monkeypatch):
    _patch_dependencies(monkeypatch)
    db = FakeDB(fail=True)

    result = health.readiness(db)

    assert isinstance(result, JSONResponse)
    assert result.status_code == 503
    assert db.rolled_back is True


def test_readiness_returns_503_when_redis_is_unavailable(monkeypatch):
    _patch_dependencies(monkeypatch, redis_ok=False)

    result = health.readiness(FakeDB())

    assert isinstance(result, JSONResponse)
    assert result.status_code == 503


def test_readiness_stays_ready_when_gpu_worker_is_offline(monkeypatch):
    _patch_dependencies(monkeypatch, redis_ok=True, gpu_online=False)

    result = health.readiness(FakeDB())

    assert result["status"] == "ready"
    assert result["gpu_worker"]["online"] is False
