import test from "node:test";
import assert from "node:assert/strict";
import {
  DARK_THEME_TOKENS,
  LIGHT_THEME_TOKENS,
  getJobStatusLabel,
  pickLocalizedText,
} from "../src/index.ts";

test("@musickh/ui provides Khmer/English labels and Light/Dark design tokens", () => {
  assert.equal(LIGHT_THEME_TOKENS.accentPink, "#EC168C");
  assert.equal(DARK_THEME_TOKENS.canvas, "#050506");
  assert.equal(getJobStatusLabel("completed", "km"), "បានបញ្ចប់");
  assert.equal(getJobStatusLabel("completed", "en"), "Completed");
  assert.equal(pickLocalizedText("km", { km: "សួស្តី", en: "Hello" }), "សួស្តី");
});
