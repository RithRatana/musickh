import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  LocalDiskStorageAdapter,
  StorageNotConfiguredError,
  UnconfiguredR2StorageAdapter,
  buildSafeObjectKey,
  validateFileMetadata,
} from "../src/index.ts";

test("@musickh/storage validates file metadata, blocks traversal, works on local disk, and fails honestly for unconfigured R2", async () => {
  const validAudio = validateFileMetadata({
    filename: "song.wav",
    mimeType: "audio/wav",
    sizeBytes: 1024,
    category: "uploads",
  });
  assert.equal(validAudio.valid, true);

  const badMime = validateFileMetadata({
    filename: "malware.exe",
    mimeType: "application/octet-stream",
    sizeBytes: 1024,
    category: "uploads",
  });
  assert.equal(badMime.valid, false);

  const tmpRoot = mkdtempSync(path.join(os.tmpdir(), "musickh-storage-test-"));
  try {
    const adapter = new LocalDiskStorageAdapter(tmpRoot);
    const key = buildSafeObjectKey("user_1", "uploads", "wav", "obj_1");
    const payload = new Uint8Array([1, 2, 3, 4]);

    const stored = await adapter.putObject(key, payload, "audio/wav");
    assert.equal(stored.sizeBytes, 4);

    const fetched = await adapter.getObject(key);
    assert.ok(fetched);
    assert.equal(fetched?.sizeBytes, 4);

    const signed = await adapter.createSignedUrl(key, "GET", 300);
    assert.equal(signed.method, "GET");

    await assert.rejects(() => adapter.getObject("../escape.txt"));
    assert.equal(await adapter.deleteObject(key), true);
  } finally {
    rmSync(tmpRoot, { recursive: true, force: true });
  }

  const r2 = new UnconfiguredR2StorageAdapter();
  await assert.rejects(() => r2.putObject(), StorageNotConfiguredError);
});
