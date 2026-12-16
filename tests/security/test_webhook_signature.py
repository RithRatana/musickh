"""Security unit tests for HMAC-SHA256 webhook signature verification."""

from __future__ import annotations

import time

from app.core.security import sign_webhook_payload, verify_webhook_signature


def test_webhook_signature_valid_roundtrip():
    secret = "whsec_test_runpod_callback_secret_32bytes"
    payload = b'{"job_id":"job_123","status":"completed"}'
    now = int(time.time())

    ts, sig = sign_webhook_payload(payload, secret, timestamp=now)
    assert sig.startswith("v1=")
    assert verify_webhook_signature(payload, sig, str(ts), secret, now=now + 10) is True


def test_webhook_signature_rejects_tampered_payload():
    secret = "whsec_test_runpod_callback_secret_32bytes"
    payload = b'{"job_id":"job_123","status":"completed"}'
    now = int(time.time())

    ts, sig = sign_webhook_payload(payload, secret, timestamp=now)
    tampered = b'{"job_id":"job_123","status":"failed"}'
    assert verify_webhook_signature(tampered, sig, str(ts), secret, now=now) is False


def test_webhook_signature_rejects_expired_replay():
    secret = "whsec_test_runpod_callback_secret_32bytes"
    payload = b'{"job_id":"job_123","status":"completed"}'
    old_ts = int(time.time()) - 600

    ts, sig = sign_webhook_payload(payload, secret, timestamp=old_ts)
    assert verify_webhook_signature(payload, sig, str(ts), secret, tolerance_seconds=300) is False


def test_webhook_signature_rejects_missing_or_wrong_secret():
    payload = b'{"job_id":"job_123"}'
    now = int(time.time())
    ts, sig = sign_webhook_payload(payload, "correct-secret", timestamp=now)

    assert verify_webhook_signature(payload, sig, str(ts), "wrong-secret", now=now) is False
    assert verify_webhook_signature(payload, "", str(ts), "correct-secret", now=now) is False
    assert verify_webhook_signature(payload, sig, "not-a-timestamp", "correct-secret", now=now) is False
