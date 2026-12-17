import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const WEB_ROOT = path.resolve(import.meta.dirname, "..");

function read(relativePath) {
  return fs.readFileSync(path.join(WEB_ROOT, relativePath), "utf8");
}

test("mixing mastering exposes simple and advanced modes", () => {
  const page = read("src/app/mixing-mastering/page.tsx");
  assert.match(page, /Simple \/ Advanced|Advanced \/ Studio|studioMode/);
  assert.match(page, /AdvancedStudioTimeline/);
});

test("advanced timeline persists project state and uploaded file references", () => {
  const timeline = read("src/components/AdvancedStudioTimeline/AdvancedStudioTimeline.tsx");
  assert.match(timeline, /musickh:mixing-mastering:advanced-project/);
  assert.match(timeline, /indexedDB\.open/);
  assert.match(timeline, /fileRef/);
  assert.match(timeline, /trimStartSec/);
  assert.match(timeline, /trimEndSec/);
});
