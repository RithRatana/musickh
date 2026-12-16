#!/usr/bin/env python3
"""Sync Khmer RVC voice models and base AI assets to Cloudflare R2.

Resolves Cloudflare R2 credentials dynamically from the Admin Encrypted Vault
(`resolve_integration_runtime_safe("cloudflare_r2")`) — zero hardcoded keys.

Standard R2 key prefixes:
  - models/rvc/weights/<voice>.pth & <voice>.index
  - models/rvc/base/hubert_base.pt & rmvpe.pt
  - models/demucs/955717e8-8726e21a.th
"""

from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "apps" / "api"))

import boto3  # noqa: E402
from app.services.integrations_vault import resolve_integration_runtime_safe  # noqa: E402

KHMER_VOICES = ("in-yeng", "keo-sarath", "pen-ran", "sinn-sisamouth")


def get_r2_client():
    rt = resolve_integration_runtime_safe("cloudflare_r2")
    vals = rt.get("values") or {}
    account_id = (vals.get("account_id") or "").strip()
    bucket = (vals.get("bucket_name") or "").strip()
    access_key = (vals.get("access_key_id") or "").strip()
    secret_key = (vals.get("secret_access_key") or "").strip()
    if not (account_id and bucket and access_key and secret_key):
        raise SystemExit(
            "ERROR: cloudflare_r2 is Not Configured in Admin Integrations Vault.\n"
            "Save Cloudflare R2 credentials in Admin Console -> Integrations Vault "
            "(/admin/settings/integrations) and re-run this script."
        )
    client = boto3.client(
        "s3",
        endpoint_url=f"https://{account_id}.r2.cloudflarestorage.com",
        aws_access_key_id=access_key,
        aws_secret_access_key=secret_key,
        region_name="auto",
    )
    return client, bucket, rt.get("source", "unknown")


def existing_objects(client, bucket: str, prefix: str) -> dict[str, int]:
    found: dict[str, int] = {}
    paginator = client.get_paginator("list_objects_v2")
    for page in paginator.paginate(Bucket=bucket, Prefix=prefix):
        for obj in page.get("Contents", []):
            found[obj["Key"]] = int(obj["Size"])
    return found


def upload_if_needed(client, bucket: str, local_path: Path, key: str, current: dict[str, int]) -> None:
    if not local_path.is_file():
        print(f"SKIP (not found locally): {local_path}")
        return
    size = local_path.stat().st_size
    if current.get(key) == size:
        print(f"OK   (already in R2): {key} ({size / (1024 * 1024):.1f} MB)")
        return
    print(f"UP   {local_path.name} -> r2://{bucket}/{key} ({size / (1024 * 1024):.1f} MB)...")
    client.upload_file(str(local_path), bucket, key)


def main() -> None:
    parser = argparse.ArgumentParser(description="Upload MusicKH AI models to Cloudflare R2 via Admin Vault.")
    parser.add_argument(
        "--trained-dir",
        default=os.path.expanduser("~/trained_models"),
        help="Local directory containing Khmer RVC .pth/.index files",
    )
    parser.add_argument("--base-dir", default="", help="Optional local directory containing hubert_base.pt, rmvpe.pt, Demucs .th")
    args = parser.parse_args()

    client, bucket, source = get_r2_client()
    print(f"Connected to R2 bucket '{bucket}' (source={source})")
    current = existing_objects(client, bucket, "models/")

    trained_dir = Path(args.trained_dir)
    for voice in KHMER_VOICES:
        for ext in (".pth", ".index"):
            fname = f"{voice}{ext}"
            upload_if_needed(client, bucket, trained_dir / fname, f"models/rvc/weights/{fname}", current)

    if args.base_dir:
        base_dir = Path(args.base_dir)
        upload_if_needed(client, bucket, base_dir / "hubert_base.pt", "models/rvc/base/hubert_base.pt", current)
        upload_if_needed(client, bucket, base_dir / "rmvpe.pt", "models/rvc/base/rmvpe.pt", current)
        upload_if_needed(client, bucket, base_dir / "955717e8-8726e21a.th", "models/demucs/955717e8-8726e21a.th", current)

    print("\n=== Verified R2 Objects (prefix: models/) ===")
    verified = existing_objects(client, bucket, "models/")
    for key in sorted(verified):
        print(f"  {key:52s} {verified[key] / (1024 * 1024):7.2f} MB")


if __name__ == "__main__":
    main()
