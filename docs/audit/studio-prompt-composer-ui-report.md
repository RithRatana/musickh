# MusicKH AI Studio — Prompt Composer UI Implementation Report

**Target:** `studio.musickh.com/create` (Local: `http://studio.localhost:3000/create`)  
**Date:** 2026-12-03

---

## 1. Reusable Components Created (`apps/web/src/components/composer/`)

All 11 requested reusable components were implemented with MusicKH AI's Deep Black Studio design system (`#09090B`, `#0C0C10`, `#111116`, `#18181F`, `#20202A`, `#2B2B36`) and user-confirmed MusicKH AI Angkor Pink (`#EC168C` / `#F472B6`) + Cyan (`#00B8CC`) accents (honoring the user's explicit instruction *"ពណ៍ pink មិនមានពណ៍ស្វាយទេ"* and subtle soft hover borders):

1. `ModeSwitcher` (`PromptComposer.tsx`) — Simple vs. Custom mode switcher preserving all prompt, lyrics, and settings across toggles.
2. `PromptComposer` (`PromptComposer.tsx`) — Prominent multiline prompt editor with EN/KH contextual example cycling (`Inspire`), Clear button, character counter (`0 / 1200`), and `⌘/Ctrl + Enter` submit shortcut.
3. `LyricsEditor` (`LyricsEditor.tsx`) — Dedicated structured lyrics editor with 8 insertable section tags (`[Intro]`, `[Verse 1]`, `[Pre-Chorus]`, `[Chorus]`, `[Verse 2]`, `[Bridge]`, `[Final Chorus]`, `[Outro]`), Custom Lyrics vs. Instrumental toggle, Clear action, character counter, and state preservation.
4. `StyleSelector` (`StyleControls.tsx`) — Curated Khmer & global genre chips + custom genre input + `Exclude Styles` (`negative_prompt`) in Custom mode.
5. `MoodSelector` (`StyleControls.tsx`) — Multi-select bilingual mood chips.
6. `VocalSelector` (`StyleControls.tsx`) — Vocal type (`Female`, `Male`, `Duet`, `Instrumental`) + Vocal language (`Khmer`, `English`, `Bilingual`), syncing `Instrumental` directly with `instrumentalOnly`.
7. `InstrumentSelector` (`StyleControls.tsx`) — Multi-select Khmer & studio instrument chips (`Roneat Ek`, `Piano`, `Acoustic Guitar`, `Drums`, `Warm Bass`, `Strings`, `Synth`, `Khim`).
8. `AdvancedSettings` (`ComposerControls.tsx`) — Collapsible studio rack with Track Title, Save to Project selector (`/projects`), Duration presets (`30s` / `60s` / `120s` / `180s`), Tempo (BPM), and `StudioAiProviderSelector`.
9. `CreditCostDisplay` (`ComposerControls.tsx`) — Displays real server-configured estimated cost loaded from `GET /api/v1/studio/runtime-config` (never hardcoded fake credits).
10. `GenerateButton` (`ComposerControls.tsx`) — Prominent Create Music button with loading spinner, empty-prompt guard, and duplicate-submission lock.
11. `GenerationResultCard` (`ComposerControls.tsx`) — Real generation job card displaying `queued`, `processing`, `completed`, and `failed` states with live progress bar, real Cancel (`/jobs/music/{id}/cancel`), and real Retry (`/jobs/music/{id}/retry`).

---

## 2. Existing Functionality Preserved
- `POST /api/v1/jobs/music` (with `title`, `prompt`, `negative_prompt`, `genre`, `duration_seconds`, `bpm`, `project_id`, `music_engine`, `instrumental`)
- Live polling of `GET /api/v1/jobs/history?limit=15`, `GET /api/v1/library/songs`, and `GET /api/v1/projects`
- Persistent bottom `AudioPlayer` playback & waveform scrubber via `StudioTrackCard` + `usePlayer()`
- Real Cancel (with server-side credit refund), Retry, and Favorite (`PATCH /api/v1/library/songs/{id}`)
- Lyrics handoff from Lyrics Studio via `sessionStorage` (`musickh_draft_lyrics`) and `?mode=instrumental` deep link

---

## 3. Missing Backend Integrations (Honest Disclosure)
- **AI-Assisted Prompt Enhancement:** Not rendered as a fake button because no `/api/v1/prompts/enhance` LLM endpoint exists yet.
- **AI Auto-Generate Lyrics:** Not claimed as operational inside `LyricsEditor` because no `/api/v1/lyrics/generate` LLM endpoint exists yet.
- **Live GPU Inference:** Runs in `AI_MOCK_MODE=True` on local CPU; RunPod GPU weights required for real ACE-Step audio synthesis.

---

## 4. Changed Files
- `apps/web/src/components/composer/PromptComposer.tsx` *(NEW)*
- `apps/web/src/components/composer/LyricsEditor.tsx` *(NEW)*
- `apps/web/src/components/composer/StyleControls.tsx` *(NEW)*
- `apps/web/src/components/composer/ComposerControls.tsx` *(NEW)*
- `apps/web/src/components/composer/index.ts` *(NEW)*
- `apps/web/src/app/create/page.tsx` *(Redesigned around the 11 reusable components)*
- `docs/audit/studio-prompt-composer-ui-report.md` *(NEW)*

---

## 5. Responsive, Build & Verification Results
- **Responsive Layout:** Desktop split-pane (`lg:flex-row`, independently scrollable composer + live tracks/queue pane); tablet/mobile stacked layout with zero horizontal overflow.
- **Lint (`npm run web:lint`):** **PASS** (0 errors, 0 warnings).
- **Typecheck (`npm run web:typecheck`):** **PASS** (0 errors).
- **Production Build (`npm run web:build`):** **PASS** (`193/193` routes compiled cleanly).
- **Screenshots:** `NOT VERIFIED` — automated Chrome screenshot capture remains blocked by macOS `EPERM` on `DevToolsActivePort`; please inspect live at `http://studio.localhost:3000/create`.
