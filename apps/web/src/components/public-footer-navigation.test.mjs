import assert from "node:assert/strict";
import test from "node:test";
import { localizePublicHref } from "./public-footer-navigation.mjs";

test("keeps English public footer links unchanged", () => {
  assert.equal(localizePublicHref("/pricing", "en"), "/pricing");
  assert.equal(localizePublicHref("/", "en"), "/");
});

test("prefixes Khmer public routes with /kh", () => {
  assert.equal(localizePublicHref("/pricing", "km"), "/kh/pricing");
  assert.equal(localizePublicHref("/", "km"), "/kh");
});

test("does not double-prefix existing Khmer routes", () => {
  assert.equal(localizePublicHref("/kh", "km"), "/kh");
  assert.equal(localizePublicHref("/kh/pricing", "km"), "/kh/pricing");
});

test("leaves non-root-relative destinations unchanged", () => {
  assert.equal(localizePublicHref("https://example.com/help", "km"), "https://example.com/help");
  assert.equal(localizePublicHref("mailto:support@example.com", "km"), "mailto:support@example.com");
});
