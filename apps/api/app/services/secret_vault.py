"""Server-side Authenticated Secret Vault for AI Provider & Music Engine API Keys.

- Uses AES-256-GCM when `cryptography` is installed, with an authenticated
  Encrypt-then-MAC (SHA-256 CTR + HMAC-SHA256) fallback using Python stdlib
  so encryption at rest works reliably in every environment.
- Derives a 256-bit key via HKDF-style SHA-256 from `SECRET_KEY` (or dedicated
  `PROVIDER_SECRETS_MASTER_KEY` env var).
- Never logs or returns plaintext secrets; produces safe masked hints only.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import os
import secrets
from dataclasses import dataclass

from app.core.config import get_settings

try:
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM

    _HAS_AESGCM = True
except ImportError:
    AESGCM = None  # type: ignore
    _HAS_AESGCM = False


@dataclass(frozen=True)
class EncryptedSecret:
    ciphertext_b64: str
    nonce_b64: str
    key_version: str
    key_hint: str


def _derive_master_key() -> bytes:
    settings = get_settings()
    raw_master = os.environ.get("PROVIDER_SECRETS_MASTER_KEY") or settings.SECRET_KEY
    return hashlib.sha256(f"musickh-ai-vault-v1:{raw_master}".encode("utf-8")).digest()


def mask_api_key(plaintext: str) -> str:
    clean = plaintext.strip()
    if len(clean) <= 8:
        return "****"
    return f"{clean[:4]}...{clean[-4:]}"


def _xor_keystream(key: bytes, nonce: bytes, data: bytes) -> bytes:
    out = bytearray(len(data))
    counter = 0
    offset = 0
    while offset < len(data):
        block = hashlib.sha256(key + nonce + counter.to_bytes(4, "big")).digest()
        chunk = data[offset : offset + len(block)]
        for i, b in enumerate(chunk):
            out[offset + i] = b ^ block[i]
        offset += len(chunk)
        counter += 1
    return bytes(out)


def encrypt_secret(plaintext: str) -> EncryptedSecret:
    clean = plaintext.strip()
    if not clean:
        raise ValueError("API key cannot be empty.")

    key = _derive_master_key()
    nonce = secrets.token_bytes(12)
    data = clean.encode("utf-8")

    if _HAS_AESGCM and AESGCM is not None:
        ct = AESGCM(key).encrypt(nonce, data, b"musickh-ai-vault")
        version = "aes256gcm-v1"
    else:
        enc = _xor_keystream(key, nonce, data)
        mac = hmac.new(key, nonce + enc + b"musickh-ai-vault", hashlib.sha256).digest()
        ct = enc + mac
        version = "hmac-ctr-v1"

    return EncryptedSecret(
        ciphertext_b64=base64.urlsafe_b64encode(ct).decode("ascii"),
        nonce_b64=base64.urlsafe_b64encode(nonce).decode("ascii"),
        key_version=version,
        key_hint=mask_api_key(clean),
    )


def decrypt_secret(ciphertext_b64: str, nonce_b64: str, key_version: str) -> str:
    key = _derive_master_key()
    ct = base64.urlsafe_b64decode(ciphertext_b64.encode("ascii"))
    nonce = base64.urlsafe_b64decode(nonce_b64.encode("ascii"))

    if key_version == "aes256gcm-v1":
        if not (_HAS_AESGCM and AESGCM is not None):
            raise RuntimeError("cryptography package required to decrypt aes256gcm-v1 secret.")
        return AESGCM(key).decrypt(nonce, ct, b"musickh-ai-vault").decode("utf-8")

    if len(ct) < 33:
        raise ValueError("Corrupted encrypted secret.")
    enc, mac = ct[:-32], ct[-32:]
    expected = hmac.new(key, nonce + enc + b"musickh-ai-vault", hashlib.sha256).digest()
    if not hmac.compare_digest(mac, expected):
        raise ValueError("Secret integrity verification failed.")
    return _xor_keystream(key, nonce, enc).decode("utf-8")
