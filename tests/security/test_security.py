import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "apps" / "api"))

from app.core.rate_limit import RateLimiter
from app.core.security import (
    create_access_token,
    decode_access_token,
    generate_csrf_token,
    hash_password,
    resolve_safe_path,
    sanitize_filename,
    validate_upload_file,
    verify_csrf_token,
    verify_password,
)


class SecurityTests(unittest.TestCase):
    def test_password_hashing_and_verification(self):
        hashed = hash_password("StrongStudioPass123!")
        self.assertTrue(verify_password("StrongStudioPass123!", hashed))
        self.assertFalse(verify_password("WrongPass!", hashed))
        with self.assertRaises(ValueError):
            hash_password("short")

    def test_jwt_create_decode_and_tamper(self):
        secret = "test-secret-key-32-bytes-minimum"
        token = create_access_token("user-123", "admin", secret, expires_minutes=10)
        payload = decode_access_token(token, secret)
        self.assertIsNotNone(payload)
        self.assertEqual(payload["sub"], "user-123")
        self.assertEqual(payload["role"], "admin")
        self.assertIsNone(decode_access_token(token + "tamper", secret))

    def test_csrf_token_lifecycle(self):
        secret = "csrf-secret-key"
        token = generate_csrf_token("sess-abc", secret)
        self.assertTrue(verify_csrf_token(token, "sess-abc", secret))
        self.assertFalse(verify_csrf_token(token, "sess-other", secret))

    def test_path_traversal_and_filename_sanitization(self):
        self.assertEqual(sanitize_filename("../../etc/passwd"), "passwd")
        with tempfile.TemporaryDirectory() as tmp:
            safe = resolve_safe_path(tmp, "uploads/track.wav")
            self.assertTrue(str(safe).startswith(str(Path(tmp).resolve())))
            with self.assertRaises(ValueError):
                resolve_safe_path(tmp, "../../etc/passwd")

    def test_upload_magic_byte_validation(self):
        wav_header = b"RIFF\x24\x00\x00\x00WAVEfmt "
        name = validate_upload_file("my vocal.wav", "audio/wav", wav_header, kind="audio")
        self.assertEqual(name, "my_vocal.wav")
        with self.assertRaises(ValueError):
            validate_upload_file("evil.exe", "application/octet-stream", b"MZ\x90\x00", kind="audio")
        with self.assertRaises(ValueError):
            validate_upload_file("fake.wav", "audio/wav", b"\x89PNG\r\n\x1a\n", kind="audio")

    def test_rate_limiter(self):
        rl = RateLimiter()
        ok1, rem1 = rl.check("ip:1", limit=2, window_seconds=60)
        ok2, rem2 = rl.check("ip:1", limit=2, window_seconds=60)
        ok3, rem3 = rl.check("ip:1", limit=2, window_seconds=60)
        self.assertTrue(ok1)
        self.assertTrue(ok2)
        self.assertFalse(ok3)
        self.assertEqual(rem3, 0)


if __name__ == "__main__":
    unittest.main()
