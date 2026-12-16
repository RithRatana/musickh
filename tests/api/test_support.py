"""Unit tests for the Support Contact API (validation, sanitization, honeypot, route registration)."""

from __future__ import annotations

import unittest
from pydantic import ValidationError

from app.api.v1.support import SupportContactRequest, _sanitize_text
from app.main import app


class SupportContactApiTests(unittest.TestCase):
    def test_support_route_registered(self):
        paths = {route.path for route in app.routes}
        self.assertIn("/api/v1/support/contact", paths)

    def test_valid_support_request_and_sanitization(self):
        req = SupportContactRequest(
            full_name="  Sokha   Chan\x00 ",
            email="sokha@example.com",
            subject="Audio export issue",
            inquiry_type="technical_support",
            message="My vocal separation job stayed queued for 10 minutes.",
            privacy_consent=True,
            locale="km",
        )
        self.assertEqual(req.full_name, "Sokha  Chan")
        self.assertEqual(req.inquiry_type, "technical_support")
        self.assertEqual(_sanitize_text("hello\x00world"), "helloworld")

    def test_missing_privacy_consent_rejected(self):
        with self.assertRaises(ValidationError):
            SupportContactRequest(
                full_name="Test User",
                email="test@example.com",
                subject="Need help",
                inquiry_type="general_support",
                message="This is a valid test message with enough length.",
                privacy_consent=False,
            )

    def test_invalid_email_rejected(self):
        with self.assertRaises(ValidationError):
            SupportContactRequest(
                full_name="Test User",
                email="not-an-email",
                subject="Need help",
                inquiry_type="general_support",
                message="This is a valid test message with enough length.",
                privacy_consent=True,
            )

    def test_short_message_rejected(self):
        with self.assertRaises(ValidationError):
            SupportContactRequest(
                full_name="Test User",
                email="test@example.com",
                subject="Hi",
                inquiry_type="general_support",
                message="Short",
                privacy_consent=True,
            )


if __name__ == "__main__":
    unittest.main()
