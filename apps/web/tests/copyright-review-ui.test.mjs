import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const WEB_ROOT = path.resolve(process.cwd(), "apps/web/src");

function readSrc(relPath) {
  return fs.readFileSync(path.join(WEB_ROOT, relPath), "utf8");
}

test("Admin /copyright review UI uses a dedicated component folder and its own CSS Module", () => {
  const componentPath = path.join(WEB_ROOT, "components/admin/copyright-review/CopyrightReviewView.tsx");
  const cssModulePath = path.join(WEB_ROOT, "components/admin/copyright-review/CopyrightReviewView.module.css");
  const barrelPath = path.join(WEB_ROOT, "components/admin/copyright-review/index.ts");
  const adminCopyrightRoute = path.join(WEB_ROOT, "app/admin/copyright/page.tsx");
  const adminCopyrightReviewRoute = path.join(WEB_ROOT, "app/admin/copyright-review/page.tsx");

  assert.equal(fs.existsSync(componentPath), true, "CopyrightReviewView.tsx must exist");
  assert.equal(fs.existsSync(cssModulePath), true, "CopyrightReviewView.module.css must exist");
  assert.equal(fs.existsSync(barrelPath), true, "index.ts barrel must exist");
  assert.equal(fs.existsSync(adminCopyrightRoute), true, "/admin/copyright/page.tsx must exist");
  assert.equal(fs.existsSync(adminCopyrightReviewRoute), true, "/admin/copyright-review/page.tsx must exist");

  const componentSrc = readSrc("components/admin/copyright-review/CopyrightReviewView.tsx");
  assert.match(componentSrc, /import styles from "\.\/CopyrightReviewView\.module\.css"/);
  assert.match(componentSrc, /\/admin\/copyright\/takedowns/);
  assert.match(componentSrc, /Keo Sarath/);
  assert.match(componentSrc, /Pen Ran/);
  assert.match(componentSrc, /Sinn Sisamouth/);
  assert.match(componentSrc, /In Yeng/);
  assert.match(componentSrc, /target_voice_is_protected/);
  assert.match(componentSrc, /submitReview\("actioned"\)/);
  assert.match(componentSrc, /submitReview\("rejected"\)/);
});

test("Admin host /copyright routes through authenticated Admin middleware and sidebar navigation", () => {
  const middlewareSrc = readSrc("middleware.ts");
  assert.match(middlewareSrc, /pathname === "\/copyright"/);
  assert.match(middlewareSrc, /url\.pathname = "\/admin\/copyright"/);

  const navSrc = readSrc("lib/admin-navigation.ts");
  assert.match(navSrc, /copyright-takedown-review/);
  assert.match(navSrc, /\/admin\/copyright/);

  // Verify Java Admin API proxy and Spring Boot AdminCopyrightController contract alignment
  const proxySrc = readSrc("lib/admin-api-proxy.ts");
  assert.match(proxySrc, /NEXT_PUBLIC_ADMIN_JAVA_API_ENABLED/);
  assert.match(proxySrc, /\$\{apiBase\}\/admin\/\$\{subPath\}/);
  const javaControllerPath = path.resolve(
    process.cwd(),
    "services/java/admin-service/src/main/java/com/musickh/admin/controller/AdminCopyrightController.java"
  );
  assert.equal(fs.existsSync(javaControllerPath), true, "AdminCopyrightController.java must exist");
  const javaControllerSrc = fs.readFileSync(javaControllerPath, "utf8");
  assert.match(javaControllerSrc, /@RequestMapping\("\/api\/v1\/admin\/copyright"\)/);
  assert.match(javaControllerSrc, /@GetMapping\("\/takedowns"\)/);
  assert.match(javaControllerSrc, /@GetMapping\("\/takedowns\/\{takedownId\}"\)/);
  assert.match(javaControllerSrc, /@PostMapping\("\/takedowns\/\{takedownId\}\/review"\)/);
});

test("Music generation composer requires explicit copyright_consent_confirmed before submit", () => {
  const createSrc = readSrc("app/create/page.tsx");
  assert.match(createSrc, /useState\(false\)/);
  assert.match(createSrc, /copyright_consent_confirmed:\s*copyrightConsent/);
  assert.match(createSrc, /copyright_consent_confirmed:\s*true/);
});

test("Voice Conversion Studio UI enforces Recording, Composition, and Lyrics rights and exposes Rights Certificate", () => {
  const vcSrc = readSrc("app/dashboard/voice-conversion/page.tsx");
  assert.match(vcSrc, /recording_rights_confirmed:\s*recordingRightsConfirmed/);
  assert.match(vcSrc, /composition_rights_confirmed:\s*compositionRightsConfirmed/);
  assert.match(vcSrc, /lyrics_rights_confirmed:\s*lyricsRightsConfirmed/);
  assert.match(vcSrc, /\/rights-certificate/);
  assert.match(vcSrc, /job\.copyright_status/);
  assert.match(vcSrc, /VoiceConversionConsentPanel/);
  assert.match(vcSrc, /FinalSongResultCard/);
  assert.doesNotMatch(vcSrc, /VoiceConversionResultsDeck/);
  assert.doesNotMatch(vcSrc, /VoiceConversionHero/);
  assert.match(vcSrc, /VoiceConversionHeader/);
  assert.match(vcSrc, /AudioWaveformPlayer/);
  assert.match(vcSrc, /VoiceModelCardGrid/);
  assert.match(vcSrc, /VoiceConversionProgressCard/);
  assert.match(vcSrc, /VoiceConversionStudioTheme\.module\.css/);
  assert.match(vcSrc, /studioStyles\.workstationGrid/);
  assert.match(vcSrc, /studioStyles\.dualDeck/);
  assert.match(vcSrc, /studioStyles\.outputStage/);
  for (const modCss of [
    "components/voice-conversion/VoiceConversionConsentPanel/VoiceConversionConsentPanel.module.css",
    "components/voice-conversion/FinalSongResultCard/FinalSongResultCard.module.css",
    "components/voice-conversion/VoiceConversionHeader/VoiceConversionHeader.module.css",
    "components/voice-conversion/AudioWaveformPlayer/AudioWaveformPlayer.module.css",
    "components/voice-conversion/VoiceModelCardGrid/VoiceModelCardGrid.module.css",
    "components/voice-conversion/VoiceConversionProgressCard/VoiceConversionProgressCard.module.css",
    "components/voice-conversion/VoiceConversionStudioTheme/VoiceConversionStudioTheme.module.css",
  ]) {
    assert.equal(fs.existsSync(path.join(WEB_ROOT, modCss)), true, `${modCss} must exist`);
  }
  const finalSongCardSrc = readSrc("components/voice-conversion/FinalSongResultCard/FinalSongResultCard.tsx");
  assert.match(finalSongCardSrc, /Final Song/);
  assert.match(finalSongCardSrc, /Download Final Song/);
  assert.doesNotMatch(finalSongCardSrc, /Original Vocals|Original Instrumental|Converted Vocals/);

  const adminSrc = readSrc("components/admin/copyright-review/CopyrightReviewView.tsx");
  assert.match(adminSrc, /target_job_copyright_status/);
});
