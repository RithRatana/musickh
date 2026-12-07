# MusicKH AI — Enterprise Typography System Implementation Report

**Date:** 2026-12-03  
**Scope:** Unified Enterprise Typography System across Public Website (`app.musickh.com`), User Studio (`studio.musickh.com`), and Admin Console (`admin.musickh.com`).

---

## 1. Files Changed
1. [`apps/web/src/app/layout.tsx`](../../apps/web/src/app/layout.tsx) — Updated `next/font/google` declarations for **Manrope** (`400`, `500`, `600`, `700`, `800`, `display: "swap"`, `preload: true`) and **Kantumruy Pro** (`subsets: ["khmer", "latin"]`, `400`, `500`, `600`, `700`, `display: "swap"`, `preload: true`).
2. [`apps/web/src/app/globals.css`](../../apps/web/src/app/globals.css) — Added Tailwind v4 `@theme inline` `--font-sans` binding (`var(--font-active-sans)`), complete 19-token responsive `clamp()` scale, button/input/navigation/table utilities, and Khmer diacritic/tracking protection rules.

---

## 2. Font Loading Implementation
- **English (`en`):** `Manrope` loaded via `next/font/google` (`--font-manrope`), weights `400, 500, 600, 700, 800`.
- **Khmer (`km`):** `Kantumruy_Pro` loaded via `next/font/google` (`--font-kantumruy-pro`), subsets `["khmer", "latin"]`, weights `400, 500, 600, 700`.
- **Zero External Runtime Requests / Zero Layout Shift:** Self-hosted automatically by `next/font` with `display: "swap"` and `preload: true`.
- **Zero `Inter` Usage:** Verified `0` `Inter` font references across `apps/web/src/`.
- **Instant No-Reload Language Switching:** `I18nProvider` updates `document.documentElement.lang` (`en` / `km`), which immediately swaps `--font-active-sans` between `var(--font-family-en)` and `var(--font-family-km)` across all components without a page reload.

---

## 3. Centralized Typography Tokens & Responsive Scale

| Token / Utility Class | CSS Variable | Mobile | Desktop | Weight | Line Height |
|---|---|---|---|---|---|
| `.text-display` | `--type-display-size` | `38px` | `56px` | `700` | `1.2` (`1.35` KH) |
| `.text-h1` | `--type-h1-size` | `32px` | `40px` | `700` | `1.25` (`1.35` KH) |
| `.text-h2` | `--type-h2-size` | `26px` | `32px` | `700` | `1.25` (`1.35` KH) |
| `.text-h3` | `--type-h3-size` | `22px` | `24px` | `600` | `1.3` (`1.35` KH) |
| `.text-h4` | `--type-h4-size` | `18px` | `20px` | `600` | `1.3` (`1.35` KH) |
| `.text-h5` | `--type-h5-size` | `17px` | `18px` | `600` | `1.35` |
| `.text-h6` | `--type-h6-size` | `16px` | `16px` | `600` | `1.35` |
| `.text-body-lg` | `--type-body-lg-size` | `16px` | `18px` | `400` | `1.6` |
| `.text-body` | `--type-body-size` | `15px` | `16px` | `400` | `1.6` (`1.7` KH) |
| `.text-body-sm` | `--type-body-sm-size` | `13px` | `14px` | `400` | `1.55` |
| `.text-caption` | `--type-caption-size` | `12px` | `12px` | `400` | `1.45` |
| `.text-label` | `--type-label-size` | `11px` | `12px` | `600` | `1.45` |
| `.text-button-lg` | `--type-button-lg-size` | `15px` | `16px` | `600` | `1.45` |
| `.text-button` | `--type-button-size` | `14px` | `14px` | `600` | `1.45` |
| `.text-button-sm` | `--type-button-sm-size` | `12px` | `12px` | `600` | `1.45` |
| `.text-input` | `--type-input-size` | `14px` | `14px` | `400` | `1.5` |
| `.text-navigation` | `--type-nav-size` | `14px` | `14px` | `600` | `1.45` |
| `.text-table-header` | `--type-table-header-size` | `12px` | `13px` | `600` | `1.45` |
| `.text-table-body` | `--type-table-body-size` | `13px` | `14px` | `400` | `1.55` |
| `.font-sans` | `--font-active-sans` | — | — | — | Switches EN/KH |

### Khmer-Specific Tuning (`html[lang="km"]`)
- Forces `letter-spacing: 0 !important` and `line-height: 1.35` on all headings (`h1`–`h6`, `.text-display`, `.text-h1`–`.text-h6`) so Khmer sub-consonants (`ជើង`) and upper diacritics never clip or collide.
- Sets `line-height: 1.7; letter-spacing: 0;` on Khmer body text and `letter-spacing: 0` on inputs, labels, tables, and buttons.

---

## 4. Verification Results

| Check | Status | Evidence |
|---|---|---|
| Font Families (`Manrope` EN + `Kantumruy Pro` KH, zero `Inter`) | **PASS** | `0` Inter references; both fonts self-hosted via `next/font/google` in `layout.tsx` |
| Complete 19-Token Responsive Scale & Utilities | **PASS** | Defined in `apps/web/src/app/globals.css` with `clamp()` and `@theme inline` |
| Instant EN/KH Font Switching via `html[lang]` | **PASS** | Verified `--font-active-sans` binding in `globals.css` + `I18nProvider.tsx` |
| ESLint (`npm run web:lint`) | **PASS** | 0 errors, 0 warnings |
| TypeScript (`npm run web:typecheck`) | **PASS** | 0 errors |
| Production Build (`npm run web:build`) | **PASS** | All `189/189` pages compiled cleanly |
| Pixel-Level Visual Inspection Across Mobile/Tablet/Desktop Viewports | **NOT VERIFIED** | Automated static, lint, typecheck, and production build checks passed; interactive browser viewport inspection was not executed in this turn |

---

## 5. Remaining Issues
- Some legacy component classes still use Tailwind's built-in `text-xs`/`text-sm`/`text-2xl` utilities directly instead of `.text-body-sm`/`.text-h2` tokens; however, all of them inherit the centralized `Manrope` / `Kantumruy Pro` font family and Khmer `letter-spacing: 0` / `line-height` protections automatically via `html[lang]`.
