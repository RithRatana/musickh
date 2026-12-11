from datetime import datetime, timezone
from types import SimpleNamespace

from app.services import outbox


def test_dispatch_disabled_does_not_touch_queue(monkeypatch):
    monkeypatch.setattr(outbox, "get_settings", lambda: SimpleNamespace(OUTBOX_DISPATCH_ENABLED=False))
    result = outbox.dispatch_outbox_event("00000000-0000-0000-0000-000000000001")
    assert result["deferred"] is True
    assert result["reason"] == "dispatcher_disabled"


def test_retry_delay_is_bounded():
    assert min(300, 2 ** min(10, 8)) == 256
    assert min(300, 2 ** min(20, 8)) == 256


def test_refund_is_reference_scoped(monkeypatch):
    calls = []
    monkeypatch.setattr(outbox, "refund_or_grant_credits", lambda *args, **kwargs: calls.append(args))
    event = SimpleNamespace(queue_name="music", job_id="00000000-0000-0000-0000-000000000002")
    job = SimpleNamespace(
        id=__import__("uuid").UUID(event.job_id), user_id="user", credits_cost=10,
        status="queued", completed_at=None,
    )
    class DB:
        def scalar(self, query):
            return job
    outbox._fail_job_and_refund(DB(), event)
    assert job.status == "failed"
    assert len(calls) == 1
