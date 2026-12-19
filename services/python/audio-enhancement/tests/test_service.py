"""Unit, API contract, and SEC-01 fail-closed auth tests for audio-enhancement."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


def test_health_and_hardware_telemetry():
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["service"] == "audio-enhancement"
    assert "hardware" in body
    assert "loaded_models" in body
    assert resp.headers.get("X-Correlation-Id")


def test_internal_endpoints_fail_closed_when_token_not_configured(monkeypatch):
    monkeypatch.delenv("INTERNAL_SERVICE_TOKEN", raising=False)
    resp = client.get("/internal/v1/capabilities")
    assert resp.status_code == 503
    assert "token" not in resp.text.lower() or "not configured" in resp.text.lower()


def test_internal_endpoints_reject_missing_and_invalid_token(monkeypatch):
    monkeypatch.setenv("INTERNAL_SERVICE_TOKEN", "test-internal-secret-value")

    r_missing = client.get("/internal/v1/capabilities")
    assert r_missing.status_code == 401
    assert "test-internal-secret-value" not in r_missing.text

    r_invalid = client.get("/internal/v1/capabilities", headers={"X-Internal-Token": "wrong-token"})
    assert r_invalid.status_code == 401
    assert "test-internal-secret-value" not in r_invalid.text


def test_capabilities_endpoint_with_valid_token(monkeypatch):
    monkeypatch.setenv("INTERNAL_SERVICE_TOKEN", "test-internal-secret-value")
    resp = client.get("/internal/v1/capabilities", headers={"X-Internal-Token": "test-internal-secret-value"})
    assert resp.status_code == 200
    body = resp.json()
    assert body["service"] == "audio-enhancement"
    assert len(body["capabilities"]) >= 1


def test_job_idempotency_and_cancellation_with_valid_token(monkeypatch):
    monkeypatch.setenv("INTERNAL_SERVICE_TOKEN", "test-internal-secret-value")
    auth_headers = {"X-Internal-Token": "test-internal-secret-value"}
    payload = {
        "job_id": "job-test-001",
        "idempotency_key": "idem-test-001",
        "language": "km",
    }
    r1 = client.post(
        "/internal/v1/jobs",
        json=payload,
        headers={**auth_headers, "X-Correlation-Id": "corr-123"},
    )
    assert r1.status_code == 202
    assert r1.json()["correlation_id"] == "corr-123"

    r2 = client.post("/internal/v1/jobs", json={**payload, "job_id": "job-test-dup"}, headers=auth_headers)
    assert r2.status_code == 202
    assert r2.json()["job_id"] == "job-test-001"

    r_get = client.get("/internal/v1/jobs/job-test-001", headers=auth_headers)
    assert r_get.status_code == 200

    r_cancel = client.post("/internal/v1/jobs/job-test-001/cancel", headers=auth_headers)
    assert r_cancel.status_code == 200


def test_build_enhancement_filters_includes_declick_dynamic_eq_and_deesser():
    from app.services.processor import build_enhancement_filters

    filters = build_enhancement_filters({"vocal_cleaning": True, "noise_reduction": True, "normalize": True})
    joined = ",".join(filters)
    assert "adeclick=" in joined
    assert "adynamicequalizer=" in joined
    assert "deesser=" in joined
    assert "equalizer=f=2800:t=q:w=1.2:g=1.8" not in joined
    assert "loudnorm=" in joined

    assert build_enhancement_filters({"vocal_cleaning": False, "noise_reduction": False, "normalize": False}) == ["anull"]
