from types import SimpleNamespace

import pytest

from app.core.rate_limit import RateLimiter, RateLimiterUnavailable
from app.core.security import validate_upload_file
from app.services import queue as queue_module


def test_rate_limiter_fails_closed_when_redis_is_not_configured():
    limiter = RateLimiter(fail_closed=True)

    with pytest.raises(RateLimiterUnavailable):
        limiter.check("rl:test", limit=2, window_seconds=60)


def test_rate_limiter_keeps_local_fallback_for_development():
    limiter = RateLimiter()
    assert limiter.check("rl:test", limit=1, window_seconds=60) == (True, 0)
    assert limiter.check("rl:test", limit=1, window_seconds=60) == (False, 0)


def test_upload_rejects_unknown_audio_signature():
    with pytest.raises(ValueError, match="signature"):
        validate_upload_file(
            filename="track.mp3",
            content_type="audio/mpeg",
            data=b"not an audio file",
            kind="audio",
        )


def test_upload_accepts_matching_wav_signature():
    safe_name = validate_upload_file(
        filename="track.wav",
        content_type="audio/wav",
        data=b"RIFF0000WAVE" + b"\x00" * 32,
        kind="audio",
    )
    assert safe_name == "track.wav"


def test_production_queue_never_uses_in_memory_fallback(monkeypatch):
    class UnavailableRedis:
        @staticmethod
        def from_url(*args, **kwargs):
            raise ConnectionError("redis unavailable")

    monkeypatch.setitem(
        __import__("sys").modules,
        "redis",
        SimpleNamespace(Redis=UnavailableRedis),
    )
    monkeypatch.setattr(
        queue_module,
        "get_settings",
        lambda: SimpleNamespace(
            REDIS_URL="redis://unavailable:6379/0",
            JOB_TIMEOUT_SECONDS=900,
            MAX_JOB_RETRIES=2,
            ALLOW_IN_MEMORY_FALLBACK=True,
            is_production=True,
        ),
    )

    service = queue_module.JobQueueService()
    result = service.enqueue_job(
        "music",
        "worker.run",
        "job-1",
        {"job_id": "job-1"},
        "idem-1",
    )

    assert result["enqueued"] is False
    assert result["duplicate"] is False
    assert "not accepted" in result["error"]
    assert service._memory_queue == []
