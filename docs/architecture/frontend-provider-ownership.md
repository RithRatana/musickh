# Frontend Provider Ownership Audit

Status: source-level provider audit; no provider, cookie, layout, or authentication behavior changed.

Inspected branch: `chore/app-public-css-modules`  
Inspected commit: `39ae1620c6030e70bba03ba2553587e32dd5379c` (targeted consumer samples; not a complete repository-wide scan)

## 1. Current Root Layout composition

File: `apps/web/src/app/layout.tsx`

All hosts currently share one Root Layout and one provider tree:

```text
html
└── body
    ├── JSON-LD script
    └── ThemeProvider (kh_web_theme / musickh_web_theme)
        └── I18nProvider (kh_locale)
            └── ToastProvider
                ├── RouteProgressBar
                └── PlayerProvider
                    └── children (all App Router surfaces)
```

The Root Layout also owns shared font loading, metadata, global CSS, locale initialization, and the `kh_admin_theme` data attribute.

## 2. Provider contracts observed in source

| Provider | Direct dependency | State / side effects | Initial ownership assessment |
|---|---|---|---|
| ThemeProvider | React context | `musickh_web_theme` localStorage and `kh_web_theme` cookie; toggles root `.dark` class | Web theme provider; do not assume Admin uses this context |
| I18nProvider | `en.json`, `km.json` | `kh_locale` localStorage/cookie; changes document lang and global animation class | Shared locale provider candidate, but locale behavior should be host-aware |
| ToastProvider | `useI18n` | Toast queue and global fixed-position UI | Surface-scoped provider candidate; requires I18n ancestor |
| PlayerProvider | `useI18n`, `resolveFileUrl` | Audio element, playback queue, global fixed player UI | Required by Studio and the Public-host `/voice-conversion` exception; do not remove from either without route-level replacement and tests |
| RouteProgressBar | Next navigation hooks | Route transition UI | Can be mounted by each surface layout |

Important implementation details:
- `ThemeProvider` accepts `attribute` and `enableSystem` props but does not use them in its implementation.
- Theme initialization reads the server cookie `kh_web_theme`, then the client may override from localStorage key `musickh_web_theme`.
- Root Layout separately reads `kh_admin_theme` and sets `data-admin-theme-pref`; this is not proof that the Admin theme system is fully isolated.
- `ToastProvider` calls `useI18n()`, so it cannot be mounted outside an I18n provider.
- `PlayerProvider` calls `useI18n()`, so it also requires I18n above it.
- I18n locale persistence currently writes `domain=.musickh.com` on all `*.musickh.com` hosts. That creates intentional cross-subdomain locale sharing today; changing it would change behavior and requires an explicit product decision.
- The global locale transition class affects the document root; moving I18n independently per host must preserve its animation and language behavior.

## 3. Surface ownership proposal (not yet implemented)

### Public
- Keep ThemeProvider: `LandingNavbar` calls `useTheme()`.
- Keep I18nProvider and ToastProvider: sampled Public pages consume both.
- Keep PlayerProvider for now: Public-host `/voice-conversion` calls `usePlayer()`.
- RouteProgressBar can be moved only after host navigation behavior is tested.

### Studio
- Keep I18nProvider, ToastProvider and PlayerProvider: sampled Studio routes and `AppShell` consume them.
- Keep theme behavior unchanged until Studio theme/global CSS consumers are fully mapped.
- RouteProgressBar can be moved only after host navigation behavior is tested.

### Admin
- Keep I18nProvider and ToastProvider: sampled Admin page and `AdminShell` consume them.
- Preserve Admin-specific theme initialization and cookie/localStorage keys.
- Do not mount PlayerProvider unless a complete scan finds an Admin consumer.
- Keep shared ThemeProvider behavior unchanged until global `.dark` class effects on Admin are audited.
- RouteProgressBar can be moved only after host navigation behavior is tested.

### Shared Root Layout
Keep only host-neutral document concerns: font variables, global reset/design tokens, metadata defaults, and the minimum HTML/body shell. Host selection should use an explicit validated host/surface resolver, not arbitrary substring matching.

## 4. Consumer evidence collected (targeted, not exhaustive)

The following branch-specific files were fetched directly from the PR branch and their imports and hook calls were inspected:

| Surface classification | File | Confirmed consumers |
|---|---|---|
| Admin | `apps/web/src/app/admin/page.tsx` | `useToast`, `useI18n` |
| Admin | `apps/web/src/components/AdminShell.tsx` | `useI18n`; also reads Admin theme preference contract |
| Studio | `apps/web/src/app/dashboard/page.tsx` | `usePlayer`, `useI18n` |
| Studio | `apps/web/src/app/create/page.tsx` | `usePlayer`, `useToast`, `useI18n` |
| Studio | `apps/web/src/app/library/page.tsx` | `usePlayer`, `useToast`, `useI18n` |
| Studio | `apps/web/src/app/projects/page.tsx` | `useToast`, `useI18n` |
| Studio | `apps/web/src/components/AppShell.tsx` | `usePlayer`, `useI18n` |

Additional source checks confirmed:
- `AudioPlayer.tsx` exports/owns `PlayerProvider` and `usePlayer`, and depends on i18n.
- `ToastProvider.tsx` owns `useToast` and depends on i18n.
- `ThemeProvider.tsx` owns `useTheme`; the sampled Admin shell did not import `useTheme`.
- `RouteProgressBar.tsx` was inspected as a provider-independent navigation UI component.

Additional Public-host source evidence was collected from:
- `apps/web/src/app/profile/page.tsx`: `useToast`, `useI18n`
- `apps/web/src/app/history/page.tsx`: `useToast`, `useI18n`
- `apps/web/src/app/playlists/page.tsx`: `useI18n`
- `apps/web/src/app/trash/page.tsx`: `useToast`, `useI18n`
- `apps/web/src/app/login/page.tsx`, `register/page.tsx`, and `forgot-password/page.tsx`: `useToast`, `useI18n`
- `apps/web/src/app/voice-conversion/page.tsx`: `usePlayer`, `useToast`, `useI18n`

The route inventory/middleware audit identifies `/voice-conversion` as a special case: it is served on the Public app host (rewritten to the public voice-conversion page), even though the same path prefix is Studio-protected on the Studio host. Therefore Public currently has a real Player consumer on this route. Removing PlayerProvider from the Public host without first changing this route's playback dependency would break functionality.

This evidence proves that Admin currently consumes Toast and i18n, and Studio consumes Player, Toast and i18n. It does **not** prove that Public has no consumers, nor that the listed files are the only consumers.

This confirms Theme, Toast and i18n are required on Public; Toast and i18n are required on Admin; and Player, Toast and i18n are required on Studio. Player is also required by the Public `/voice-conversion` exception. It still does not prove the sampled files are the only consumers.

A complete branch-specific scan is still required for:
- `usePlayer`, `PlayerProvider`, `useToast`, `ToastProvider`
- `useTheme`, `ThemeProvider`, `kh_admin_theme`, `kh_web_theme`
- `useI18n`, `I18nProvider`, `kh_locale`
- `RouteProgressBar`
- direct reads/writes of `document.documentElement.classList`, locale cookies and theme cookies.

GitHub code search used during this audit did not return branch-specific consumer results, so absence of consumers cannot be inferred from empty search results. Do not remove or relocate providers based only on this inventory.

## 5. Updated ownership implications

- Public `LandingNavbar` imports and calls `useTheme()` from `ThemeProvider`; therefore Public demonstrably requires the current Theme context for its theme toggle.
- `AdminShell` does not use the shared `useTheme()` in the inspected implementation. It maintains Admin theme state through `data-admin-theme-pref`, `data-admin-theme`, `musickh_admin_theme` localStorage and `kh_admin_theme` cookie. This is evidence of a separate Admin theme mechanism, not yet proof that the root shared `.dark` class has no Admin consumers or side effects.
- Root `ThemeProvider` currently wraps all hosts and mutates the global `.dark` class plus `musickh_web_theme` localStorage / `kh_web_theme` cookie. Keep this behavior unchanged until Admin and Studio global CSS/theme dependencies are fully audited.
- Do not remove Toast or i18n from any of the three surfaces based on the current evidence.
- Do not remove Player from Public while the Public-host `/voice-conversion` page calls `usePlayer`.
- A future optimization may split Player into a route-scoped provider for the Public voice-conversion exception and a Studio-wide provider, but only after route-level playback behavior and navigation persistence are tested. This is a proposal, not an implemented change.
- Admin theme remains a separate audit item; the Admin shell reads its own theme preference, and no theme-provider extraction is authorized by this evidence alone.

## 6. Safe extraction sequence

1. Complete consumer scan on the PR head branch and map every consumer to Public, Studio, Admin, or shared.
2. Add provider/layout tests for each host and test SSR + hydration.
3. Introduce explicit surface layout wrappers while keeping the existing Root provider tree as a compatibility fallback.
4. Move one provider at a time only after complete consumer mapping; preserve Public Player behavior on `/voice-conversion` and keep ThemeProvider on Public.
5. Test locale persistence across subdomains and theme initialization on all three hosts.
6. Verify Admin role/session cookies remain unchanged and never become shared customer state.
7. Only then simplify Root Layout.

## 7. Related CSS isolation audit

See `docs/architecture/frontend-global-css-isolation-audit.md` for source evidence that broad `html.dark` selectors can cross Public, Studio and Admin DOM boundaries. Theme Provider extraction must address this risk with explicit surface scopes and host-level tests; do not treat separate Admin theme state as sufficient CSS isolation.

## 8. Verification status

- Source-level dependency edges: inspected.
- Targeted consumer evidence: verified for the listed Admin, Public and Studio files above.
- Theme consumer evidence: verified for Public `LandingNavbar`; Admin theme uses a separate state mechanism in the inspected `AdminShell`.
- Complete repository-wide consumer map: incomplete / not verified.
- Cookie-domain behavior: source inspected; browser behavior not tested.
- SSR/hydration: not tested.
- TypeScript, ESLint, Next.js production build, backend tests and Docker Compose validation: passed in GitHub Actions run #85 on commit `72548167c5dac4c9dfc19570d6bf106aa9a8565b`.
- Browser SSR/hydration and host-level regression: not tested.
- Production changes: none.
