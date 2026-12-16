"""Unit tests for Resend password reset email delivery."""

from __future__ import annotations

import pytest

from app.services import password_reset_email


class _Response:
    def __init__(self, status_code: int = 200):
        self.status_code = status_code

    def raise_for_status(self):
        if self.status_code >= 400:
            raise RuntimeError("provider error")


def test_password_reset_email_sends_expiring_single_use_link(monkeypatch):
    captured = {}

    def fake_post(url, **kwargs):
        captured["url"] = url
        captured.update(kwargs)
        return _Response()

    monkeypatch.setattr(password_reset_email.httpx, "post", fake_post)
    settings = type("Settings", (), {
        "RESEND_API_KEY": "test-key",
        "RESEND_FROM_EMAIL": "MusicKH AI <no-reply@musickh.com>",
    })()

    password_reset_email.send_password_reset_email(
        to_email="customer@example.com",
        reset_url="https://app.musickh.com/forgot-password#token=opaque-token",
        settings=settings,
    )

    assert captured["url"] == "https://api.resend.com/emails"
    assert captured["headers"]["Authorization"] == "Bearer test-key"
    assert captured["json"]["to"] == ["customer@example.com"]
    assert "opaque-token" in captured["json"]["text"]
    assert "1 hour" in captured["json"]["text"]
    assert captured["timeout"] == 10.0


def test_password_reset_email_fails_closed_without_provider_credentials():
    settings = type("Settings", (), {
        "RESEND_API_KEY": "",
        "RESEND_FROM_EMAIL": "MusicKH AI <no-reply@musickh.com>",
    })()

    with pytest.raises(RuntimeError, match="not configured"):
        password_reset_email.send_password_reset_email(
            to_email="customer@example.com",
            reset_url="https://app.musickh.com/forgot-password#token=opaque-token",
            settings=settings,
        )


def test_password_reset_email_raises_on_provider_failure(monkeypatch):
    monkeypatch.setattr(
        password_reset_email.httpx,
        "post",
        lambda *args, **kwargs: _Response(status_code=401),
    )
    settings = type("Settings", (), {
        "RESEND_API_KEY": "test-key",
        "RESEND_FROM_EMAIL": "MusicKH AI <no-reply@musickh.com>",
    })()

    with pytest.raises(RuntimeError, match="provider error"):
        password_reset_email.send_password_reset_email(
            to_email="customer@example.com",
            reset_url="https://app.musickh.com/forgot-password#token=opaque-token",
            settings=settings,
        )
