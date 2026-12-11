# Frontend Host and Theme Regression Test Plan

## Status

Planning only. This document records the test strategy from source inspection at commit \`8e1df3d64a366ef59938dbcfab2470f9cbab879c\`. No runtime code, routes, cookies, providers, CSS, dependencies, or deployment settings are changed by this plan.

## Current test infrastructure

- \`apps/web/package.json\` exposes \`lint\`, \`typecheck\`, and \`build\`.
- The frontend package does not currently declare Playwright, Vitest, Jest, or React Testing Library.
- The repository has CI coverage for frontend lint/typecheck/build and a Python surface-import boundary checker.
- Backend/package tests exist, but they do not verify browser-computed styles or host-specific rendering.
- Therefore host-level CSS/theme isolation is currently **not verified** by an automated browser regression suite.

## Source-level risks to verify

1. The root layout wraps all host routes with one ThemeProvider, I18nProvider, ToastProvider, RouteProgressBar, and PlayerProvider.
2. ThemeProvider toggles the document-wide \`.dark\` class and persists \`musickh_web_theme\` / \`kh_web_theme\`.
3. Global CSS contains selectors beginning with \`html.dark\`, including broad \`body\`, \`header\`, and \`footer\` selectors, plus generic utility selectors.
4. Admin has a separate theme preference (\`kh_admin_theme\`, \`data-admin-theme-pref\`, and Admin shell theme attributes), but this does not by itself prove immunity from global \`html.dark\` selectors.
5. Studio has scoped \`.studio-workspace-dark\` tokens and descendants, but root-level dark selectors may still affect elements outside those scopes.
6. Public pages include at least one PlayerProvider consumer (\`/voice-conversion\`); provider removal or relocation must wait for a complete consumer map.

These are source-level observations, not confirmed user-visible defects.

## Required browser regression matrix

Run against isolated local/staging host configurations with production-like hostnames and test accounts. Never use real customer/admin sessions or production data.

| Surface | Host | Scenarios | Required assertions |
|---|---|---|---|
| Public | \`app.musickh.com\` | Initial light/dark preference, toggle theme, EN/KM locale, homepage and public voice-conversion | Public theme applies; no Studio/Admin shell styles leak; locale and navigation remain correct |
| Studio | \`studio.musickh.com\` | Authenticated dashboard, create, library, settings; light/dark preference combinations | Studio layout remains stable; Public theme changes do not unexpectedly recolor Studio; protected routes retain no-store/auth behavior |
| Admin | \`admin.musickh.com\` | Admin login, authenticated shell, separate Admin theme preference, customer web theme light/dark combinations | Admin theme remains independently controlled; no unintended global dark overrides; admin-only navigation remains guarded |
| Cross-host | All three | Open hosts in separate tabs; change theme/locale in one host; reload each host | Cookie/localStorage scope and intended shared locale behavior are preserved; no session/role crossover |
| Responsive | All three | 320px, 375px, 768px, 1024px, 1440px | No horizontal overflow, clipped controls, broken nav, or overlapping fixed UI |
| Accessibility | All three | Keyboard navigation, focus states, reduced motion, color contrast spot checks | Focus remains visible; reduced-motion rules respected; interactive controls remain usable |

## Test design

- Prefer Playwright for true multi-host browser coverage if approved; use separate browser contexts for Public, Studio, and Admin identities.
- Map local hostnames to the same test server (for example via Playwright's \`baseURL\` and host header or a local reverse proxy). Do not weaken middleware host checks to simplify tests.
- Seed only synthetic users and sessions in isolated test infrastructure.
- Assert computed values for representative elements (body background/color, header/footer, \`.studio-panel\`, \`.glossy-surface\`, Admin shell surfaces), not merely class presence.
- Capture screenshots for light/dark combinations at desktop and mobile widths; use visual diffs only after a stable baseline is reviewed.
- Include route smoke tests for Public, Studio, and Admin redirects/guards without modifying their current behavior.
- Keep browser tests separate from unit/lint/typecheck steps so infrastructure failures are diagnosable.

## Safe implementation sequence

1. Approve a browser-test dependency and runner strategy; inspect existing CI/browser availability and lockfile policy.
2. Add Playwright configuration and a minimal smoke test on a dedicated test branch. Do not add it to production runtime dependencies.
3. Add host routing and auth-boundary smoke tests using synthetic identities.
4. Add theme-computed-style tests for the three hosts and all relevant theme combinations.
5. Establish reviewed screenshot baselines and responsive checks.
6. Only after tests pass, prepare a minimal CSS scope change proposal with exact selectors and rollback steps.
7. Move or split providers only after a repository-wide consumer scan and provider-specific regression coverage.

## Exit criteria before changing global theme selectors or provider placement

- All three hostnames render in isolated browser contexts.
- Studio and Admin auth guards are verified with valid, invalid, expired, and wrong-role synthetic sessions.
- Theme changes on one surface do not produce unintended computed-style changes on the other surfaces.
- Public PlayerProvider-dependent routes continue to work.
- EN/KM locale behavior and existing cookie semantics remain unchanged.
- Responsive, reduced-motion, and accessibility smoke checks pass.
- CI verifies the tests on the exact PR head commit.

## Not in scope

- No route-group moves.
- No changes to middleware, API endpoints, auth/session cookies, role checks, providers, or global CSS.
- No Vercel project split or deployment changes.
- No production testing or production data access.
