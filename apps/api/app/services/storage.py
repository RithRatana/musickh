"""
Object Storage Adapter for KH MUSIC AI VOICE.
Supports:
- LocalStorageAdapter for macOS / Docker local development
- R2StorageAdapter (S3-compatible via boto3) for Cloudflare R2 private buckets with presigned URLs
"""

from __future__ import annotations

import hashlib
import hmac
import time
from urllib.parse import urlencode
from abc import ABC, abstractmethod
from pathlib import Path
from typing import Optional

from app.core.config import Settings, get_settings
from app.core.security import resolve_safe_path


class StorageNotConfiguredError(RuntimeError):
    """Raised when a requested storage backend lacks required configuration."""


def _validate_object_key(key: str) -> None:
    if not key or len(key) > 512 or key.startswith("/") or ".." in key or "\\" in key or "\x00" in key:
        raise ValueError("Unsafe storage object key.")


class StorageAdapter(ABC):
    @abstractmethod
    def put_bytes(self, key: str, data: bytes, content_type: str = "application/octet-stream") -> str:
        raise NotImplementedError

    @abstractmethod
    def put_file(self, key: str, file_path: Path, content_type: str = "application/octet-stream") -> str:
        raise NotImplementedError

    @abstractmethod
    def get_bytes(self, key: str) -> bytes:
        raise NotImplementedError

    @abstractmethod
    def download_to_path(self, key: str, dest_path: Path) -> Path:
        raise NotImplementedError

    @abstractmethod
    def delete(self, key: str) -> bool:
        raise NotImplementedError

    @abstractmethod
    def exists(self, key: str) -> bool:
        raise NotImplementedError

    @abstractmethod
    def create_signed_download_url(self, key: str, expires_seconds: int = 900, filename: Optional[str] = None) -> str:
        raise NotImplementedError

    @abstractmethod
    def create_signed_upload_url(self, key: str, content_type: str, expires_seconds: int = 900) -> str:
        raise NotImplementedError


class LocalStorageAdapter(StorageAdapter):
    def __init__(self, base_path: str, signing_secret: str) -> None:
        self.base_path = Path(base_path).resolve()
        self.base_path.mkdir(parents=True, exist_ok=True)
        self.signing_secret = signing_secret

    def _safe_target(self, key: str) -> Path:
        return resolve_safe_path(self.base_path, key.lstrip("/"))

    def put_bytes(self, key: str, data: bytes, content_type: str = "application/octet-stream") -> str:
        target = self._safe_target(key)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        return key

    def put_file(self, key: str, file_path: Path, content_type: str = "application/octet-stream") -> str:
        target = self._safe_target(key)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(Path(file_path).read_bytes())
        return key

    def get_bytes(self, key: str) -> bytes:
        target = self._safe_target(key)
        if not target.exists():
            raise FileNotFoundError(f"Storage object not found: {key}")
        return target.read_bytes()

    def download_to_path(self, key: str, dest_path: Path) -> Path:
        data = self.get_bytes(key)
        dest_path.parent.mkdir(parents=True, exist_ok=True)
        dest_path.write_bytes(data)
        return dest_path

    def delete(self, key: str) -> bool:
        target = self._safe_target(key)
        if target.exists():
            target.unlink()
            return True
        return False

    def exists(self, key: str) -> bool:
        return self._safe_target(key).exists()

    def _sign(self, key: str, expires_at: int) -> str:
        msg = f"{key}:{expires_at}".encode("utf-8")
        return hmac.new(self.signing_secret.encode("utf-8"), msg, hashlib.sha256).hexdigest()

    def verify_local_signature(self, key: str, expires_at: int, signature: str) -> bool:
        if expires_at < int(time.time()):
            return False
        expected = self._sign(key, expires_at)
        return hmac.compare_digest(expected, signature)

    def create_signed_download_url(self, key: str, expires_seconds: int = 900, filename: Optional[str] = None) -> str:
        expires_at = int(time.time()) + expires_seconds
        sig = self._sign(key, expires_at)
        params = {"key": key, "expires": expires_at, "sig": sig}
        if filename:
            params["filename"] = filename
        return f"/api/v1/library/files/local-download?{urlencode(params)}"

    def create_signed_upload_url(self, key: str, content_type: str, expires_seconds: int = 900) -> str:
        expires_at = int(time.time()) + expires_seconds
        sig = self._sign(key, expires_at)
        return f"/api/v1/library/files/local-upload?key={key}&expires={expires_at}&sig={sig}"


class R2StorageAdapter(StorageAdapter):
    """Cloudflare R2 S3-compatible private bucket adapter."""

    def __init__(self, settings: Settings, override_values: Optional[dict[str, str]] = None) -> None:
        import boto3
        from botocore.config import Config

        vals = override_values or {}
        account_id = (vals.get("account_id") or settings.R2_ACCOUNT_ID or "").strip()
        bucket_name = (vals.get("bucket_name") or settings.R2_BUCKET_NAME or "").strip()
        access_key_id = (vals.get("access_key_id") or settings.R2_ACCESS_KEY_ID or "").strip()
        secret_access_key = (vals.get("secret_access_key") or settings.R2_SECRET_ACCESS_KEY or "").strip()
        endpoint = (
            (vals.get("endpoint_url") or "").strip()
            or (f"https://{account_id}.r2.cloudflarestorage.com" if account_id else "")
            or (settings.R2_ENDPOINT_URL or "").strip()
        )

        self.bucket = bucket_name
        self.client = boto3.client(
            "s3",
            endpoint_url=endpoint,
            aws_access_key_id=access_key_id,
            aws_secret_access_key=secret_access_key,
            region_name="auto",
            config=Config(signature_version="s3v4"),
        )

    def put_bytes(self, key: str, data: bytes, content_type: str = "application/octet-stream") -> str:
        _validate_object_key(key)
        self.client.put_object(Bucket=self.bucket, Key=key, Body=data, ContentType=content_type)
        return key

    def put_file(self, key: str, file_path: Path, content_type: str = "application/octet-stream") -> str:
        _validate_object_key(key)
        with open(file_path, "rb") as f:
            self.client.put_object(Bucket=self.bucket, Key=key, Body=f, ContentType=content_type)
        return key

    def get_bytes(self, key: str) -> bytes:
        _validate_object_key(key)
        resp = self.client.get_object(Bucket=self.bucket, Key=key)
        return resp["Body"].read()

    def download_to_path(self, key: str, dest_path: Path) -> Path:
        _validate_object_key(key)
        dest_path.parent.mkdir(parents=True, exist_ok=True)
        self.client.download_file(self.bucket, key, str(dest_path))
        return dest_path

    def delete(self, key: str) -> bool:
        _validate_object_key(key)
        self.client.delete_object(Bucket=self.bucket, Key=key)
        return True

    def exists(self, key: str) -> bool:
        _validate_object_key(key)
        try:
            self.client.head_object(Bucket=self.bucket, Key=key)
            return True
        except Exception:
            return False

    def create_signed_download_url(self, key: str, expires_seconds: int = 900, filename: Optional[str] = None) -> str:
        _validate_object_key(key)
        params: dict = {"Bucket": self.bucket, "Key": key}
        if filename:
            params["ResponseContentDisposition"] = f'attachment; filename="{filename}"'
        return self.client.generate_presigned_url("get_object", Params=params, ExpiresIn=expires_seconds)

    def create_signed_upload_url(self, key: str, content_type: str, expires_seconds: int = 900) -> str:
        _validate_object_key(key)
        return self.client.generate_presigned_url(
            "put_object",
            Params={"Bucket": self.bucket, "Key": key, "ContentType": content_type},
            ExpiresIn=expires_seconds,
        )


def get_storage_adapter(settings: Optional[Settings] = None, db: Optional[object] = None) -> StorageAdapter:
    cfg = settings or get_settings()
    try:
        from app.services.integrations_vault import resolve_integration_runtime_safe

        vault_r2 = resolve_integration_runtime_safe("cloudflare_r2", db=db, settings=cfg)  # type: ignore[arg-type]
    except Exception:
        vault_r2 = {"configured": False, "source": "not_configured", "values": {}}

    if vault_r2.get("source") == "dashboard" and vault_r2.get("configured"):
        return R2StorageAdapter(cfg, override_values=vault_r2.get("values") or {})

    if cfg.STORAGE_BACKEND.lower() == "r2":
        missing = [name for name in ("R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET_NAME") if not getattr(cfg, name, "").strip()]
        if missing:
            raise StorageNotConfiguredError(f"R2 storage is not configured: missing {', '.join(missing)}")
        return R2StorageAdapter(cfg)
    return LocalStorageAdapter(cfg.LOCAL_STORAGE_PATH, cfg.SECRET_KEY)
