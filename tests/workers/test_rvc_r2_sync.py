"""Cloudflare R2 RVC model sync tests that do not access a network or credentials."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from scripts.sync_rvc_models_from_r2 import sync_rvc_models


class FakePaginator:
    def __init__(self, pages):
        self.pages = pages

    def paginate(self, **kwargs):
        return iter(self.pages)


class FakeS3Client:
    def __init__(self, pages, contents):
        self.pages = pages
        self.contents = contents
        self.downloaded_keys = []

    def get_paginator(self, operation_name):
        if operation_name != "list_objects_v2":
            raise AssertionError(f"Unexpected operation: {operation_name}")
        return FakePaginator(self.pages)

    def download_file(self, bucket, key, filename):
        self.downloaded_keys.append(key)
        Path(filename).write_bytes(self.contents[key])


class R2ModelSyncTests(unittest.TestCase):
    def test_syncs_pth_and_index_across_paginated_r2_results(self):
        prefix = "models/rvc/weights/"
        pages = [
            {"Contents": [{"Key": f"{prefix}voice-a.pth", "Size": 5, "ETag": '"a"'}]},
            {
                "Contents": [
                    {"Key": f"{prefix}voice-a.index", "Size": 5, "ETag": '"b"'},
                    {"Key": f"{prefix}readme.txt", "Size": 4, "ETag": '"c"'},
                ]
            },
        ]
        client = FakeS3Client(
            pages,
            {
                f"{prefix}voice-a.pth": b"model",
                f"{prefix}voice-a.index": b"index",
            },
        )

        with tempfile.TemporaryDirectory() as temp_dir:
            target = Path(temp_dir)
            results = sync_rvc_models(
                client,
                "models",
                target,
                required_files={"voice-a.pth", "voice-a.index"},
            )

            self.assertEqual((target / "voice-a.pth").read_bytes(), b"model")
            self.assertEqual((target / "voice-a.index").read_bytes(), b"index")
            self.assertEqual([item.action for item in results], ["synced", "synced"])
            self.assertEqual(len(client.downloaded_keys), 2)

    def test_missing_requested_model_fails_before_download(self):
        prefix = "models/rvc/weights/"
        client = FakeS3Client(
            [{"Contents": [{"Key": f"{prefix}other.pth", "Size": 4, "ETag": '"a"'}]}],
            {f"{prefix}other.pth": b"data"},
        )

        with tempfile.TemporaryDirectory() as temp_dir:
            with self.assertRaisesRegex(FileNotFoundError, "missing.pth"):
                sync_rvc_models(
                    client,
                    "models",
                    Path(temp_dir),
                    required_files={"missing.pth"},
                )
            self.assertEqual(client.downloaded_keys, [])

    def test_changed_r2_etag_replaces_same_size_cached_model(self):
        prefix = "models/rvc/weights/"
        key = f"{prefix}voice-a.pth"
        with tempfile.TemporaryDirectory() as temp_dir:
            target = Path(temp_dir)
            first = FakeS3Client(
                [{"Contents": [{"Key": key, "Size": 4, "ETag": '"old"'}]}],
                {key: b"old!"},
            )
            sync_rvc_models(first, "models", target)

            updated = FakeS3Client(
                [{"Contents": [{"Key": key, "Size": 4, "ETag": '"new"'}]}],
                {key: b"new!"},
            )
            results = sync_rvc_models(updated, "models", target)

            self.assertEqual((target / "voice-a.pth").read_bytes(), b"new!")
            self.assertEqual(results[0].action, "synced")

    def test_removes_only_unchanged_models_owned_by_the_previous_manifest(self):
        prefix = "models/rvc/weights/"
        first_key = f"{prefix}managed.pth"
        remaining_key = f"{prefix}remaining.pth"
        with tempfile.TemporaryDirectory() as temp_dir:
            target = Path(temp_dir)
            first = FakeS3Client(
                [{
                    "Contents": [
                        {"Key": first_key, "Size": 5, "ETag": '"managed"'},
                        {"Key": remaining_key, "Size": 5, "ETag": '"remaining"'},
                    ]
                }],
                {first_key: b"model", remaining_key: b"other"},
            )
            sync_rvc_models(first, "models", target)
            (target / "manual.pth").write_bytes(b"local")

            updated = FakeS3Client(
                [{"Contents": [{"Key": remaining_key, "Size": 5, "ETag": '"remaining"'}]}],
                {remaining_key: b"other"},
            )
            results = sync_rvc_models(updated, "models", target)

            self.assertFalse((target / "managed.pth").exists())
            self.assertEqual((target / "manual.pth").read_bytes(), b"local")
            self.assertIn("removed", [item.action for item in results])

    def test_preserves_modified_model_when_r2_object_is_removed(self):
        prefix = "models/rvc/weights/"
        key = f"{prefix}managed.pth"
        with tempfile.TemporaryDirectory() as temp_dir:
            target = Path(temp_dir)
            first = FakeS3Client(
                [{"Contents": [{"Key": key, "Size": 5, "ETag": '"a"'}]}],
                {key: b"model"},
            )
            sync_rvc_models(first, "models", target)
            (target / "managed.pth").write_bytes(b"other")

            remaining_key = f"{prefix}remaining.pth"
            updated = FakeS3Client(
                [{"Contents": [{"Key": remaining_key, "Size": 4, "ETag": '"b"'}]}],
                {remaining_key: b"stay"},
            )
            sync_rvc_models(updated, "models", target)

            self.assertEqual((target / "managed.pth").read_bytes(), b"other")


if __name__ == "__main__":
    unittest.main()
