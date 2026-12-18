#!/usr/bin/env python3
"""Sync RVC .pth/.index assets from Cloudflare R2 without logging credentials."""

from __future__ import annotations

import hashlib
import json
import os
import sys
import tempfile
from dataclasses import dataclass
from pathlib import Path, PurePosixPath
from typing import Any


DEFAULT_PREFIX = "models/rvc/weights/"
MODEL_SUFFIXES = {".pth", ".index"}
R2_ENV_NAMES = (
    "R2_ACCOUNT_ID",
    "R2_BUCKET_NAME",
    "R2_ACCESS_KEY_ID",
    "R2_SECRET_ACCESS_KEY",
)


@dataclass(frozen=True)
class SyncedModel:
    filename: str
    size_bytes: int
    action: str


def parse_required_model_files(value: str) -> set[str]:
    required: set[str] = set()
    for raw_name in value.split(","):
        name = raw_name.strip()
        if not name:
            continue
        path = PurePosixPath(name)
        if path.name != name or path.suffix.lower() not in MODEL_SUFFIXES:
            raise ValueError(
                "RVC_REQUIRED_MODEL_FILES must contain comma-separated .pth or .index filenames only."
            )
        required.add(name)
    return required


def validate_local_required_files(model_dir: Path, required_files: set[str]) -> None:
    missing = sorted(name for name in required_files if not (model_dir / name).is_file())
    if missing:
        raise FileNotFoundError(
            "Required RVC model file(s) are missing locally: " + ", ".join(missing)
        )


def _read_manifest(path: Path) -> dict[str, dict[str, Any]]:
    if not path.exists():
        return {}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise RuntimeError("The local RVC R2 sync manifest is unreadable.") from exc
    if not isinstance(data, dict):
        raise RuntimeError("The local RVC R2 sync manifest has an invalid format.")
    return data


def _sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as model_file:
        for chunk in iter(lambda: model_file.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def sync_rvc_models(
    s3_client: Any,
    bucket: str,
    model_dir: Path,
    *,
    prefix: str = DEFAULT_PREFIX,
    required_files: set[str] | None = None,
) -> list[SyncedModel]:
    """Paginate the R2 prefix and atomically update flat model assets in model_dir."""
    required = required_files or set()
    normalized_prefix = prefix.rstrip("/") + "/"
    model_dir.mkdir(parents=True, exist_ok=True)

    objects_by_name: dict[str, dict[str, Any]] = {}
    paginator = s3_client.get_paginator("list_objects_v2")
    for page in paginator.paginate(Bucket=bucket, Prefix=normalized_prefix):
        for obj in page.get("Contents", []):
            key = str(obj.get("Key") or "")
            if not key.startswith(normalized_prefix):
                continue
            relative = PurePosixPath(key[len(normalized_prefix):])
            filename = relative.name
            if not filename or PurePosixPath(filename).suffix.lower() not in MODEL_SUFFIXES:
                continue
            if filename in objects_by_name:
                raise RuntimeError(
                    f"Multiple R2 objects map to the same RVC filename '{filename}'."
                )
            objects_by_name[filename] = obj

    missing_from_r2 = sorted(required - objects_by_name.keys())
    if missing_from_r2:
        raise FileNotFoundError(
            "Required RVC model file(s) are missing from the configured R2 prefix: "
            + ", ".join(missing_from_r2)
        )
    if not objects_by_name:
        raise FileNotFoundError(
            "No .pth or .index RVC model files were found in the configured R2 prefix."
        )

    manifest_path = model_dir / ".rvc-r2-sync.json"
    previous_manifest = _read_manifest(manifest_path)
    next_manifest: dict[str, dict[str, Any]] = {}
    results: list[SyncedModel] = []

    with tempfile.TemporaryDirectory(prefix=".rvc-r2-sync-", dir=model_dir) as temp_dir:
        temp_root = Path(temp_dir)
        for filename, obj in sorted(objects_by_name.items()):
            target = model_dir / filename
            size_bytes = int(obj.get("Size") or 0)
            etag = str(obj.get("ETag") or "")
            if size_bytes <= 0:
                raise RuntimeError(f"R2 object '{filename}' is empty or has invalid size metadata.")

            old_entry = previous_manifest.get(filename, {})
            if not isinstance(old_entry, dict):
                old_entry = {}
            is_current = (
                bool(etag)
                and target.is_file()
                and target.stat().st_size == size_bytes
                and old_entry.get("etag") == etag
                and old_entry.get("size_bytes") == size_bytes
            )
            if is_current:
                action = "current"
                file_sha256 = old_entry.get("sha256")
                if not isinstance(file_sha256, str) or not file_sha256:
                    file_sha256 = _sha256_file(target)
            else:
                temp_file = temp_root / filename
                s3_client.download_file(bucket, str(obj["Key"]), str(temp_file))
                if not temp_file.is_file() or temp_file.stat().st_size != size_bytes:
                    raise RuntimeError(
                        f"Downloaded RVC model '{filename}' failed its size check."
                    )
                os.replace(temp_file, target)
                file_sha256 = _sha256_file(target)
                action = "synced"

            next_manifest[filename] = {
                "etag": etag,
                "size_bytes": size_bytes,
                "sha256": file_sha256,
            }
            results.append(SyncedModel(filename, size_bytes, action))

        for filename, old_entry in sorted(previous_manifest.items()):
            if filename in objects_by_name or not isinstance(old_entry, dict):
                continue
            safe_name = (
                PurePosixPath(filename).name == filename
                and PurePosixPath(filename).suffix.lower() in MODEL_SUFFIXES
            )
            expected_hash = old_entry.get("sha256")
            target = model_dir / filename
            if (
                safe_name
                and isinstance(expected_hash, str)
                and target.is_file()
                and target.stat().st_size == old_entry.get("size_bytes")
                and _sha256_file(target) == expected_hash
            ):
                target.unlink()
                results.append(
                    SyncedModel(filename, int(old_entry.get("size_bytes") or 0), "removed")
                )

        temp_manifest = temp_root / ".rvc-r2-sync.json"
        temp_manifest.write_text(
            json.dumps(next_manifest, sort_keys=True, indent=2) + "\n",
            encoding="utf-8",
        )
        os.replace(temp_manifest, manifest_path)

    return results


def _configured_r2_values() -> dict[str, str]:
    return {name: os.getenv(name, "").strip() for name in R2_ENV_NAMES}


def main() -> int:
    try:
        required = parse_required_model_files(os.getenv("RVC_REQUIRED_MODEL_FILES", ""))
    except ValueError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 2

    values = _configured_r2_values()
    provided = [name for name, value in values.items() if value]
    model_dir = Path(os.getenv("RVC_MODEL_ROOT", "/opt/rvc/assets/weights"))
    prefix = os.getenv("RVC_R2_PREFIX", DEFAULT_PREFIX).strip() or DEFAULT_PREFIX

    if provided and len(provided) != len(R2_ENV_NAMES):
        missing_vars = ", ".join(name for name, value in values.items() if not value)
        print(
            "ERROR: R2 configuration is incomplete; missing environment variable(s): "
            + missing_vars,
            file=sys.stderr,
        )
        return 2

    if not provided:
        try:
            validate_local_required_files(model_dir, required)
        except FileNotFoundError as exc:
            print(f"ERROR: {exc}", file=sys.stderr)
            return 2
        print("RVC R2 sync skipped: no R2_* environment variables configured.")
        return 0

    try:
        import boto3

        s3_client = boto3.client(
            "s3",
            endpoint_url=f"https://{values['R2_ACCOUNT_ID']}.r2.cloudflarestorage.com",
            aws_access_key_id=values["R2_ACCESS_KEY_ID"],
            aws_secret_access_key=values["R2_SECRET_ACCESS_KEY"],
            region_name="auto",
        )
        results = sync_rvc_models(
            s3_client,
            values["R2_BUCKET_NAME"],
            model_dir,
            prefix=prefix,
            required_files=required,
        )
    except FileNotFoundError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 2
    except Exception as exc:
        response = getattr(exc, "response", None)
        error_code = response.get("Error", {}).get("Code") if isinstance(response, dict) else None
        safe_reason = str(error_code or type(exc).__name__)
        print(
            f"ERROR: RVC R2 model sync failed ({safe_reason}); check R2 configuration, "
            "bucket permissions, prefix, and network connectivity.",
            file=sys.stderr,
        )
        return 2

    for result in results:
        print(f"RVC model {result.action}: {result.filename} ({result.size_bytes} bytes)")
    print(f"RVC R2 sync complete: {len(results)} model file(s) checked.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
