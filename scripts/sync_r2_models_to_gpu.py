#!/usr/bin/env python3
"""Non-destructive R2-to-GPU RVC model synchronization.

Requires R2_* environment variables or the MusicKH Admin encrypted vault.
Existing files are never overwritten; SHA256 is reported for every object.
"""

from __future__ import annotations

import argparse
import hashlib
import os
import sys
from pathlib import Path

import boto3

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "apps" / "api"))


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def resolve_r2() -> tuple[str, str, object]:
    account_id = os.getenv("R2_ACCOUNT_ID", "").strip()
    bucket = os.getenv("R2_BUCKET_NAME", "").strip()
    access_key = os.getenv("R2_ACCESS_KEY_ID", "").strip()
    secret_key = os.getenv("R2_SECRET_ACCESS_KEY", "").strip()

    if not all((account_id, bucket, access_key, secret_key)):
        try:
            from app.services.integrations_vault import resolve_integration_runtime_safe

            runtime = resolve_integration_runtime_safe("cloudflare_r2")
            values = runtime.get("values") or {}
            account_id = str(values.get("account_id") or "").strip()
            bucket = str(values.get("bucket_name") or "").strip()
            access_key = str(values.get("access_key_id") or "").strip()
            secret_key = str(values.get("secret_access_key") or "").strip()
        except Exception:
            runtime = {"configured": False}

    if not all((account_id, bucket, access_key, secret_key)):
        raise SystemExit("ERROR: Cloudflare R2 is not configured.")

    client = boto3.client(
        "s3",
        endpoint_url=f"https://{account_id}.r2.cloudflarestorage.com",
        aws_access_key_id=access_key,
        aws_secret_access_key=secret_key,
        region_name="auto",
    )
    return bucket, "models/rvc/weights/", client


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--destination", default="/opt/rvc/assets/weights")
    parser.add_argument("--sync", action="store_true", help="Download missing model pairs")
    args = parser.parse_args()

    bucket, prefix, client = resolve_r2()
    paginator = client.get_paginator("list_objects_v2")
    objects = []
    for page in paginator.paginate(Bucket=bucket, Prefix=prefix):
        objects.extend(page.get("Contents", []))

    pth = sorted(obj["Key"] for obj in objects if obj["Key"].lower().endswith(".pth"))
    index = sorted(obj["Key"] for obj in objects if obj["Key"].lower().endswith(".index"))

    print(f"R2 model objects: {len(pth)} .pth, {len(index)} .index")
    destination = Path(args.destination)
    destination.mkdir(parents=True, exist_ok=True)

    for key in sorted(set(pth + index)):
        head = client.head_object(Bucket=bucket, Key=key)
        remote_size = int(head["ContentLength"])
        filename = Path(key).name
        target = destination / filename
        print(f"{filename}: size={remote_size}, sha256=remote-unavailable" if not args.sync else f"{filename}: size={remote_size}")

        if not args.sync:
            continue
        if target.exists():
            if target.stat().st_size == remote_size:
                print(f"  cached: sha256={sha256(target)}")
            else:
                print("  mismatch: existing file differs by size; not overwritten")
            continue

        target.parent.mkdir(parents=True, exist_ok=True)
        client.download_file(bucket, key, str(target))
        if target.stat().st_size != remote_size:
            target.unlink(missing_ok=True)
            raise SystemExit(f"ERROR: downloaded size mismatch for {filename}")
        if filename.lower().endswith(".pth") and target.stat().st_size < 1024 * 1024:
            target.unlink(missing_ok=True)
            raise SystemExit(f"ERROR: invalid RVC checkpoint size for {filename}")
        if filename.lower().endswith(".index") and target.stat().st_size < 1024:
            target.unlink(missing_ok=True)
            raise SystemExit(f"ERROR: invalid RVC index size for {filename}")
        print(f"  downloaded: sha256={sha256(target)}")

    pairs = []
    for pth_key in pth:
        stem = Path(pth_key).stem
        if f"models/rvc/weights/{stem}.index" in index:
            pairs.append(stem)
    print("Paired model IDs: " + (", ".join(pairs) if pairs else "none"))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
