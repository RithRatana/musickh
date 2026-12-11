"""Password reset email delivery through the Resend API."""

from __future__ import annotations

import html

import httpx


def send_password_reset_email(*, to_email: str, reset_url: str, settings) -> None:
    api_key = (settings.RESEND_API_KEY or "").strip()
    from_email = (settings.RESEND_FROM_EMAIL or "").strip()
    if not api_key or not from_email:
        raise RuntimeError("Password reset email provider is not configured.")

    safe_url = html.escape(reset_url, quote=True)
    response = httpx.post(
        "https://api.resend.com/emails",
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        json={
            "from": from_email,
            "to": [to_email],
            "subject": "Reset your MusicKH AI password",
            "text": (
                "We received a request to reset your MusicKH AI password. "
                "Use the link below within 1 hour. If you did not request this, "
                "you can safely ignore this email.\n\n"
                f"{reset_url}\n"
            ),
            "html": (
                "<p>We received a request to reset your MusicKH AI password.</p>"
                "<p>This link expires in 1 hour and can only be used once.</p>"
                f'<p><a href="{safe_url}">Reset my password</a></p>'
                "<p>If you did not request this, you can safely ignore this email.</p>"
            ),
        },
        timeout=10.0,
    )
    response.raise_for_status()
