"""
Application Security Module for KH MUSIC AI VOICE.
Handles:
- Password hashing (Argon2id with PBKDF2-SHA256 fallback)
- Signed session / JWT tokens
- CSRF token generation & validation (double-submit HMAC)
- Safe filename sanitization & path traversal prevention
- Audio & image upload MIME + magic-byte validation
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import time
from pathlib import Path
from typing import Any, Dict, Optional

try:
    from argon2 import PasswordHasher
    from argon2.exceptions import VerifyMismatchError

    _ARGON2_HASHER = PasswordHasher(
        time_cost=2, memory_cost=65536, parallelism=2, hash_len=32, salt_len=16
    )
    HAS_ARGON2 = True
except ImportError:
    _ARGON2_HASHER = None
    HAS_ARGON2 = False

ALLOWED_AUDIO_MIME_TYPES = {
    "audio/mpeg",
    "audio/mp3",
    "audio/wav",
    "audio/x-wav",
    "audio/wave",
    "audio/flac",
    "audio/ogg",
    "audio/mp4",
    "audio/x-m4a",
    "audio/aac",
}

ALLOWED_AUDIO_EXTENSIONS = {".mp3", ".wav", ".flac", ".ogg", ".m4a", ".aac"}
ALLOWED_IMAGE_MIME_TYPES = {"image/png", "image/jpeg", "image/webp"}
ALLOWED_IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp"}

_SAFE_FILENAME_RE = re.compile(r"[^A-Za-z0-9._-]+")


def hash_password(password: str) -> str:
    if len(password) < 8:
        raise ValueError("Password must be at least 8 characters long.")
    if HAS_ARGON2 and _ARGON2_HASHER is not None:
        return _ARGON2_HASHER.hash(password)
    salt = secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 310_000)
    return "pbkdf2_sha256$310000${}${}".format(
        base64.urlsafe_b64encode(salt).decode("ascii"),
        base64.urlsafe_b64encode(dk).decode("ascii"),
    )


def verify_password(password: str, stored_hash: str) -> bool:
    if not stored_hash or not password:
        return False
    if stored_hash.startswith("$argon2") and HAS_ARGON2 and _ARGON2_HASHER is not None:
        try:
            return _ARGON2_HASHER.verify(stored_hash, password)
        except VerifyMismatchError:
            return False
    if stored_hash.startswith("pbkdf2_sha256$"):
        try:
            _, iter_str, salt_b64, dk_b64 = stored_hash.split("$", 3)
            iterations = int(iter_str)
            salt = base64.urlsafe_b64decode(salt_b64.encode("ascii"))
            expected = base64.urlsafe_b64decode(dk_b64.encode("ascii"))
            actual = hashlib.pbkdf2_hmac(
                "sha256", password.encode("utf-8"), salt, iterations
            )
            return hmac.compare_digest(actual, expected)
        except Exception:
            return False
    return False


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode((data + padding).encode("ascii"))


def create_access_token(
    subject: str,
    role: str,
    secret_key: str,
    expires_minutes: int = 60,
    extra: Optional[Dict[str, Any]] = None,
) -> str:
    now = int(time.time())
    payload: Dict[str, Any] = {
        "sub": subject,
        "role": role,
        "iat": now,
        "exp": now + expires_minutes * 60,
        "jti": secrets.token_hex(12),
    }
    if extra:
        payload.update(extra)
    header = {"alg": "HS256", "typ": "JWT"}
    h_enc = _b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    p_enc = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{h_enc}.{p_enc}".encode("ascii")
    sig = hmac.new(secret_key.encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{h_enc}.{p_enc}.{_b64url_encode(sig)}"


def decode_access_token(token: str, secret_key: str) -> Optional[Dict[str, Any]]:
    try:
        parts = token.split(".")
        if len(parts) != 3:
            return None
        h_enc, p_enc, s_enc = parts
        signing_input = f"{h_enc}.{p_enc}".encode("ascii")
        expected_sig = hmac.new(
            secret_key.encode("utf-8"), signing_input, hashlib.sha256
        ).digest()
        actual_sig = _b64url_decode(s_enc)
        if not hmac.compare_digest(expected_sig, actual_sig):
            return None
        payload = json.loads(_b64url_decode(p_enc).decode("utf-8"))
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        return payload
    except Exception:
        return None


def generate_csrf_token(session_id: str, csrf_secret: str) -> str:
    nonce = secrets.token_hex(16)
    msg = f"{session_id}:{nonce}".encode("utf-8")
    sig = hmac.new(csrf_secret.encode("utf-8"), msg, hashlib.sha256).hexdigest()
    return f"{nonce}.{sig}"


def verify_csrf_token(token: str, session_id: str, csrf_secret: str) -> bool:
    try:
        nonce, sig = token.split(".", 1)
        msg = f"{session_id}:{nonce}".encode("utf-8")
        expected = hmac.new(csrf_secret.encode("utf-8"), msg, hashlib.sha256).hexdigest()
        return hmac.compare_digest(sig, expected)
    except Exception:
        return False


def sanitize_filename(filename: str, fallback: str = "upload.bin") -> str:
    base = os.path.basename(filename or "").strip()
    if not base:
        return fallback
    raw_path = Path(base)
    raw_ext = raw_path.suffix.lower()
    raw_stem = raw_path.stem if raw_ext else base
    clean_stem = _SAFE_FILENAME_RE.sub("_", raw_stem).strip("._")
    clean_ext = re.sub(r"[^a-z0-9.]", "", raw_ext)
    if clean_ext and not clean_ext.startswith("."):
        clean_ext = f".{clean_ext}"
    if not clean_stem and not clean_ext:
        return fallback
    if not clean_stem:
        clean_stem = "audio"
    return f"{clean_stem[:100]}{clean_ext}"


def resolve_safe_path(base_dir: str | Path, relative_path: str) -> Path:
    base = Path(base_dir).resolve()
    candidate = (base / relative_path).resolve()
    if base != candidate and base not in candidate.parents:
        raise ValueError("Path traversal detected.")
    return candidate


def detect_magic_mime(header: bytes) -> Optional[str]:
    if header.startswith(b"RIFF") and header[8:12] == b"WAVE":
        return "audio/wav"
    if header.startswith(b"ID3") or (len(header) >= 2 and header[0] == 0xFF and (header[1] & 0xE0) == 0xE0):
        return "audio/mpeg"
    if header.startswith(b"fLaC"):
        return "audio/flac"
    if header.startswith(b"OggS"):
        return "audio/ogg"
    if len(header) >= 8 and header[4:8] == b"ftyp":
        return "audio/mp4"
    if header.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if header.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if header.startswith(b"RIFF") and header[8:12] == b"WEBP":
        return "image/webp"
    return None


def validate_upload_file(
    filename: str,
    content_type: str,
    data: bytes,
    kind: str = "audio",
    max_bytes: int = 50 * 1024 * 1024,
) -> str:
    if not data:
        raise ValueError("Uploaded file is empty.")
    if len(data) > max_bytes:
        raise ValueError(f"File exceeds maximum allowed size of {max_bytes // (1024 * 1024)} MB.")

    safe_name = sanitize_filename(filename)
    ext = Path(safe_name).suffix.lower()
    magic = detect_magic_mime(data[:32])

    normalized_type = (content_type or "").lower().strip()
    generic_type = normalized_type in ("", "application/octet-stream")

    if kind == "audio":
        if ext not in ALLOWED_AUDIO_EXTENSIONS:
            raise ValueError(f"Unsupported audio file extension: {ext}")
        if not generic_type and normalized_type not in ALLOWED_AUDIO_MIME_TYPES:
            raise ValueError(f"Unsupported audio MIME type: {content_type}")
        expected_magic = {
            ".mp3": {"audio/mpeg"},
            ".wav": {"audio/wav"},
            ".flac": {"audio/flac"},
            ".ogg": {"audio/ogg"},
            ".m4a": {"audio/mp4"},
            ".aac": {"audio/mpeg"},
        }
        if magic not in expected_magic[ext]:
            raise ValueError("File content signature does not match the declared audio format.")
        if not generic_type:
            compatible_types = {
                "audio/mpeg": {"audio/mpeg", "audio/mp3", "audio/aac"},
                "audio/wav": {"audio/wav", "audio/x-wav", "audio/wave"},
                "audio/flac": {"audio/flac"},
                "audio/ogg": {"audio/ogg"},
                "audio/mp4": {"audio/mp4", "audio/x-m4a"},
            }
            if normalized_type not in compatible_types.get(magic, set()):
                raise ValueError("Declared audio MIME type does not match the file signature.")
    elif kind == "image":
        if ext not in ALLOWED_IMAGE_EXTENSIONS:
            raise ValueError(f"Unsupported image file extension: {ext}")
        if not generic_type and normalized_type not in ALLOWED_IMAGE_MIME_TYPES:
            raise ValueError(f"Unsupported image MIME type: {content_type}")
        expected_magic = {
            ".png": "image/png",
            ".jpg": "image/jpeg",
            ".jpeg": "image/jpeg",
            ".webp": "image/webp",
        }
        if magic != expected_magic[ext]:
            raise ValueError("File content signature does not match the declared image format.")
        if not generic_type:
            compatible_types = {
                "image/png": {"image/png"},
                "image/jpeg": {"image/jpeg"},
                "image/webp": {"image/webp"},
            }
            if normalized_type not in compatible_types[magic]:
                raise ValueError("Declared image MIME type does not match the file signature.")
    else:
        raise ValueError(f"Unknown upload kind: {kind}")

    return safe_name


def hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def sign_webhook_payload(payload: bytes, secret: str, timestamp: Optional[int] = None) -> tuple[int, str]:
    """
    Create an HMAC-SHA256 webhook signature over `{timestamp}.{payload}` to protect
    RunPod job callbacks and future billing/external webhooks against spoofing & replay.
    """
    if not secret:
        raise ValueError("Webhook secret must not be empty.")
    ts = int(time.time()) if timestamp is None else int(timestamp)
    signed_bytes = f"{ts}.".encode("utf-8") + payload
    digest = hmac.new(secret.encode("utf-8"), signed_bytes, hashlib.sha256).hexdigest()
    return ts, f"v1={digest}"


def verify_webhook_signature(
    payload: bytes,
    signature_header: str,
    timestamp_header: str,
    secret: str,
    tolerance_seconds: int = 300,
    now: Optional[int] = None,
) -> bool:
    """
    Constant-time verification of HMAC-SHA256 webhook signature with replay window check.
    """
    if not secret or not signature_header or not timestamp_header:
        return False
    try:
        ts = int(timestamp_header.strip())
    except ValueError:
        return False

    current_time = int(time.time()) if now is None else int(now)
    if abs(current_time - ts) > tolerance_seconds:
        return False

    _, expected = sign_webhook_payload(payload, secret, timestamp=ts)
    return hmac.compare_digest(expected, signature_header.strip())
