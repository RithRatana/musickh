# Frontend Global CSS Isolation Audit

Status: source-level audit; documentation only. No CSS, layout, provider, or runtime behavior changed.

Inspected branch: `chore/app-public-css-modules`  
Inspected commit: `39ae1620c6030e70bba03ba2553587e32dd5379c`

## Scope and evidence

Inspected:
- `apps/web/src/app/globals.css` (65,262 characters; approximately 418 top-level selector groups by a lightweight source scan)
- `apps/web/src/app/layout.tsx` and the shared root ThemeProvider composition (documented in `frontend-provider-ownership.md`)
- CSS file inventory under `apps/web/src`

This is not a complete selector-to-component usage scan, browser visual regression, or computed-style audit. Counts are source-level indicators, not CSS runtime metrics.

## Findings

### F1 — High: the shared `html.dark` theme rules are not surface-isolated

The root `ThemeProvider` toggles the document-level `.dark` class using the customer web theme preference. The same global stylesheet contains broad selectors under `html.dark`, including:
- `html.dark body` (global background and text)
- `html.dark header` and `html.dark footer`
- generic utility selectors such as `.bg-white`, `.text-[#171717]`, and `.btn-secondary`
- `html.dark .studio-panel`, `.glossy-surface`, and `.nav-dropdown`

These rules are not restricted to a Public surface root. Therefore, the customer web theme class can affect elements rendered on Studio and Admin hosts as well, depending on their markup and class usage. Admin has its own `kh_admin_theme` / `musickh_admin_theme` state, but that separate state does not prevent global `html.dark` selectors from matching Admin DOM.

Evidence: `globals.css` lines 1219–1356; root ThemeProvider wiring in `app/layout.tsx`.

Risk: theme preference on one host can influence presentation on another host because the shared document class and global selectors cross the surface boundary. Actual visual impact on each route requires browser verification.

Recommendation:
1. Do not remove or rename `.dark` globally in this change.
2. Introduce explicit theme scope roots per surface (for example, a Public root attribute/class) in a planned migration.
3. Scope Public dark selectors to the Public root; keep Admin selectors under `[data-admin-shell="true"]` / `[data-admin-theme]`; keep Studio dark selectors under `.studio-workspace-dark`.
4. Add host-level tests for Public dark/light, Studio dark workspace, and Admin dark/light before changing selectors.
5. Preserve SSR initial theme and existing cookie/localStorage contracts during migration.

### F2 — Medium: shared global selectors intentionally style multiple surfaces

Examples include:
- `.app-shell-layout` and `.public-shell-layout` animation rules in the same selector groups.
- Shared `.btn-primary`, `.btn-secondary`, `.btn-logo`, and `.btn-neon` rules.
- Global button radius rules that explicitly apply across Public, Studio, and Admin.
- `.skeleton-shimmer` has both `html.dark` and Admin-theme-specific branches.

Some cross-surface sharing is intentional design-system behavior. Do not mechanically move these selectors into one surface without checking all consumers.

Recommendation: classify global rules as (a) truly shared design tokens/reset, (b) shared component primitives, or (c) surface-specific rules. Keep only (a) in the global stylesheet; use shared component styles or surface-scoped CSS for (b)/(c).

### F3 — Medium: Studio token remapping is scoped, but global CSS still carries substantial surface styling

The `.studio-workspace-dark` root scopes Studio-specific tokens and many child selectors. This is a useful isolation boundary. However, the same global stylesheet also includes large Admin-specific animation/theme blocks and Public/Studio shared layout animations. The stylesheet remains a cross-surface coupling point.

Recommendation: migrate only after an inventory maps each selector to actual consumers. Keep the Studio token root intact until route-level regression coverage exists.

### F4 — Low / maintainability: CSS Modules migration is partial

The current source tree has CSS Modules for Public components (including compatibility/duplicate locations), while the global stylesheet remains large and legacy global component styles are still present. The current migration should be treated as incremental, not a completed global-CSS isolation.

Recommendation:
- Keep legacy selectors until consumer/import scans prove they are unused.
- Avoid duplicate module implementations becoming divergent; select one canonical surface component path and retain compatibility re-exports as needed.
- Add CSS ownership metadata to the component migration checklist.

## Priority plan

1. **P0 — Verify theme leakage in browsers:** compare Public, Studio and Admin hosts with independent theme preferences; capture before/after screenshots and computed styles for body/header/footer/buttons/cards.
2. **P1 — Add isolation tests:** assert Admin theme does not depend on `kh_web_theme`; assert Public theme does not alter Admin/Studio; assert Studio workspace token scope does not leak outside its root.
3. **P1 — Add explicit surface theme scopes:** implement only after approval and tests; preserve current SSR and persistence behavior.
4. **P2 — Classify and shrink globals:** migrate surface-specific selector groups to surface CSS or component CSS Modules incrementally.
5. **P2 — Verify responsive and reduced-motion behavior:** Desktop, Tablet, Mobile, and `prefers-reduced-motion`.

## Verification status

- Source inspection: completed for the files listed above.
- Complete global selector consumer map: not completed.
- Computed-style / browser cross-host test: not tested.
- SSR/hydration theme interaction: not tested.
- Runtime CSS changes: none.
- Production changes: none.
