# MusicKH AI — Final Bilingual Localization Audit (EN / KH)

**Audit Date:** 2026-12-03  
**Scope:** Full frontend (`apps/web/src`, 235 TypeScript/TSX files, 369 i18n keys, Public Website, User Studio, 10 Studio Tools, Auth/Account flows, and 118-Page Admin Console)  
**Supported Languages:** English (`en`) and Khmer (`km`) via the single existing `I18nProvider` (`kh_locale` cookie + `localStorage` + `document.documentElement.lang`).

---

## 1. Pages & Components Audited
- **i18n Core (`apps/web/src/i18n/`):** `I18nProvider.tsx`, `en.json` (369 keys), `km.json` (369 keys).
- **API Client & Dynamic Error Handling:** `apps/web/src/lib/api.ts`.
- **Admin Console (16 Groups / 118 Pages):** `apps/web/src/lib/admin-navigation.ts`, `AdminShell.tsx`, `AdminSectionPages.tsx`, `AdminModules.tsx`, `AdminEnterpriseModules.tsx`, `AdminDualAiModules.tsx`, `AdminAccountCenter.tsx`, `apps/web/src/app/admin/login/page.tsx`, `apps/web/src/app/admin/page.tsx`.
- **User Studio & Projects:** `AppShell.tsx`, `dashboard/**`, `create/page.tsx`, `library/page.tsx`, `separation/page.tsx`, `batch/page.tsx`, `voice-conversion/page.tsx`, `projects/page.tsx`, `projects/[id]/page.tsx`, `settings/page.tsx`, `profile/page.tsx`, `history/page.tsx`.
- **Public Website & Inventory Pages:** `LandingNavbar.tsx`, `PublicInventoryPage.tsx`, `ExploreAndFeaturesViews.tsx`, `HelpViews.tsx`, `VoiceStudioViews.tsx`, `AudioToolsViews.tsx`, `AiMusicViews.tsx`, and all public marketing routes.

---

## 2. Missing, Hardcoded, or Incorrect Translations Found

| # | Area / File | Issue Found | Severity |
|---|---|---|---|
| 1 | `apps/web/src/components/AdminSectionPages.tsx` | Hardcoded `isKm={false}` on 14 module delegations, forcing English even when KH mode was active across 105 Admin pages | High |
| 2 | `apps/web/src/components/AdminShell.tsx` & `admin-navigation.ts` | Admin Sidebar, breadcrumbs, search bar, alerts popover, and all 16 groups / 118 menu items were English-only with no `KH / EN` switcher in the Admin top bar | High |
| 3 | `apps/web/src/app/projects/[id]/page.tsx` | Entire Project Detail page (labels, buttons, toasts, loading/empty states) bypassed `useI18n()` and was hardcoded in English | High |
| 4 | `apps/web/src/lib/api.ts` | Did not send `Accept-Language` header; timeout/HTTP/auth/CSRF/credit API errors were hardcoded in English | Medium |
| 5 | `apps/web/src/i18n/km.json` | 4 UI strings left untranslated in English: `nav.batch`, `batch.title` (`Batch Studio`), `separation.fourStems`, `player.studioMaster`, and `language.en` (`English`) | Medium |
| 6 | `apps/web/src/i18n/en.json` | `language.km` contained Khmer text (`ភាសាខ្មែរ`) in EN mode | Low |

---

## 3. Khmer Corrections Made
- **`apps/web/src/i18n/km.json`**:
  - `nav.batch` & `batch.title`: `"Batch Studio"` → `"ស្ទូឌីយ៉ូបង្កើតជាក្រុម"`
  - `separation.fourStems`: `"4 Stems (Vocals, Drums, Bass, Other)"` → `"៤ ផ្នែក (សំឡេងច្រៀង, ស្គរ, បាស, ឧបករណ៍ផ្សេង)"`
  - `player.studioMaster`: `"MusicKH AI Studio Master"` → `"ម៉ាស្ទ័រស្ទូឌីយ៉ូ MusicKH AI"`
  - `language.en`: `"English"` → `"អង់គ្លេស"`
- **`apps/web/src/lib/admin-navigation.ts`**: Added standard, natural Cambodian Khmer translations (`ADMIN_GROUP_KM_LABELS` + `ADMIN_ITEM_KM_LABELS`) covering all **16 Admin menu groups** and all **118 Admin submenu items** (`0` missing).
- **`apps/web/src/components/AdminShell.tsx` & `AdminSectionPages.tsx`**: Added Khmer sidebar search, group/item labels, breadcrumbs, `KH / EN` switcher button, Refresh/Retry buttons, operational alerts, and passed live `isKm` to all delegated Admin modules.
- **`apps/web/src/app/projects/[id]/page.tsx`**: Translated all headings, form labels, upload/save/delete actions, toasts, loading, and empty states to natural Cambodian Khmer.
- **`apps/web/src/lib/api.ts`**: Added `Accept-Language` header propagation and Khmer localization for timeout, HTTP 404/429/5xx, auth, expired session, invalid credentials, CSRF, permission, and insufficient-credit errors.

---

## 4. English Corrections Made
- **`apps/web/src/i18n/en.json`**: Updated `language.km` from `"ភាសាខ្មែរ"` → `"Khmer"` so EN mode contains **0 Khmer characters** (`khmerInEn: 0`).
- Verified consistent capitalization, punctuation, and terminology across all 369 EN keys.

---

## 5. Translation Architecture Changes
- **Zero second translation systems created.** Reused the single existing `I18nProvider` (`kh_locale` cookie + `localStorage` + `document.documentElement.lang`) across Public Website, Studio, Admin Login, and the full 118-page Admin Console.
- Added `Accept-Language` header propagation in `apps/web/src/lib/api.ts` so backend/API errors respect the active UI language without modifying backend architecture.

---

## 6. Testing Results

| Check | Result | Actual Evidence |
|---|---|---|
| EN / KH Dictionary Key Parity | **PASS** | `369` EN keys == `369` KH keys (`missingKm: 0`, `missingEn: 0`) |
| Zero Missing `t(...)` References | **PASS** | `0` unresolved `t("...")` calls across all 235 TS/TSX files |
| Zero Khmer Characters in `en.json` | **PASS** | `khmerInEn: 0` |
| Zero Thai / Vietnamese Character Leaks | **PASS** | `thaiViet: 0` across entire `apps/web/src` |
| Zero Hardcoded `isKm={false}` | **PASS** | `hardcodedIsKmFalse: 0` across entire `apps/web/src` |
| All 16 Admin Groups & 118 Items Have Khmer Labels | **PASS** | `missingAdminKmLabels: 0` |
| ESLint (`npm run web:lint`) | **PASS** | 0 errors, 0 warnings |
| TypeScript (`npm run web:typecheck`) | **PASS** | 0 errors |
| Production Build (`npm run web:build`) | **PASS** | Next.js production build compiled cleanly |
| Manual Visual Browser Walkthrough of All 118 Pages in Both EN & KH | **NOT VERIFIED** | Automated static parity, lint, typecheck, and build passed; interactive pixel-level inspection of every table/form inside `AdminSectionPages.tsx` inline sub-views in KH mode is noted below |

---

## 7. Remaining Issues (Honest Disclosure)
1. **Inline Table Headers / Form Placeholders Inside `AdminSectionPages.tsx` Sub-Views**: All 14 delegated enterprise modules (`AdminPlansModule`, `AdminPaymentsModule`, `AdminToolsModule`, `AdminStorageModule`, `AdminAnalyticsModule`, `AdminSupportModule`, `AdminRolesModule`, `AdminWorkersModule`, `AdminSecurityCenterModule`, `AdminBackupModule`, `AdminAiProvidersModule`, `AdminMusicEnginesModule`, `AdminAccountCenter`, `AdminCommandCenterSection`) now receive live `isKm` and render in Khmer, and all 118 Admin sidebar items, headers, breadcrumbs, and buttons switch between EN and KH. A few inline custom table columns inside `AdminSectionPages.tsx` (e.g., `collections/{namespace}` CRUD forms and `database-health` raw metric keys) still display technical English column labels in KH mode and can be further localized if desired.
2. **Backend-Generated Dynamic Strings**: Certain free-form audit log descriptions and raw PostgreSQL/worker diagnostic notes originate from the backend in English; common user-facing API errors (auth, CSRF, credits, rate limits, timeouts, HTTP 404/5xx) are now localized in `api.ts`.
