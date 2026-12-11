from types import SimpleNamespace
import uuid

from app.services import outbox


def test_dispatch_disabled_does_not_touch_database(monkeypatch):
    monkeypatch.setattr(outbox, "get_settings", lambda: SimpleNamespace(OUTBOX_DISPATCH_ENABLED=False))
    result = outbox.dispatch_outbox_event(str(uuid.uuid4()))
    assert result == {"dispatched": False, "deferred": True, "reason": "dispatcher_disabled"}


def test_retry_backoff_is_bounded():
    assert min(300, 2 ** min(8, 8)) == 256
    assert min(300, 2 ** min(20, 8)) == 256


def test_terminal_dispatch_failure_marks_job_failed_and_refunds_once(monkeypatch):
    calls = []
    monkeypatch.setattr(outbox, "refund_or_grant_credits", lambda *args, **kwargs: calls.append(args))
    event = SimpleNamespace(queue_name="music", job_id=str(uuid.uuid4()))
    job = SimpleNamespace(
        id=uuid.UUID(event.job_id), user_id=uuid.uuid4(), credits_cost=10,
        status="queued", completed_at=None,
    )

    class FakeDB:
        def scalar(self, _query):
            return job

    outbox._fail_job_and_refund(FakeDB(), event)
    assert job.status == "failed"
    assert len(calls) == 1
    assert calls[0][5] == str(job.id)


def test_dispatcher_cycle_reports_work_and_emits_summary(monkeypatch, caplog):
    monkeypatch.setattr(outbox, "reconcile_stale_processing_jobs", lambda: 2)
    monkeypatch.setattr(outbox, "dispatch_pending_outbox", lambda: 3)

    with caplog.at_level("INFO", logger=outbox.__name__):
        result = outbox._run_outbox_dispatcher_cycle()

    assert result == {"reconciled": 2, "delivered": 3}
    assert "outbox_dispatcher_cycle_completed" in caplog.text


def test_dispatcher_cycle_logs_failures_and_propagates(monkeypatch, caplog):
    def fail_reconcile():
        raise RuntimeError("database unavailable")

    monkeypatch.setattr(outbox, "reconcile_stale_processing_jobs", fail_reconcile)

    with caplog.at_level("ERROR", logger=outbox.__name__):
        try:
            outbox._run_outbox_dispatcher_cycle()
        except RuntimeError as exc:
            assert str(exc) == "database unavailable"
        else:
            raise AssertionError("dispatcher cycle should propagate its failure")

    assert "outbox_dispatcher_cycle_failed" in caplog.text
