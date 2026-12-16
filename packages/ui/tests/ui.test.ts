import test from "node:test";
import assert from "node:assert/strict";
import {
  DARK_THEME_TOKENS,
  LIGHT_THEME_TOKENS,
  NEON_BRAND_TOKENS,
  getJobStatusLabel,
  pickLocalizedText,
} from "../src/index.ts";

test("@musickh/ui provides Khmer/English labels and Neon Purple × Magenta design tokens", () => {
  assert.equal(NEON_BRAND_TOKENS.midnightNavy, "#080B1A");
  assert.equal(NEON_BRAND_TOKENS.neonPurple, "#B026FF");
  assert.equal(NEON_BRAND_TOKENS.neonMagenta, "#FF2BD6");
  assert.equal(DARK_THEME_TOKENS.canvas, "#080B1A");
  assert.equal(LIGHT_THEME_TOKENS.textPrimary, "#080B1A");
  assert.equal(getJobStatusLabel("completed", "km"), "បានបញ្ចប់");
  assert.equal(getJobStatusLabel("completed", "en"), "Completed");
  assert.equal(pickLocalizedText("km", { km: "សួស្តី", en: "Hello" }), "សួស្តី");
});
