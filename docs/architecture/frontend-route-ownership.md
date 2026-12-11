# Frontend Route Ownership Inventory

Status: Read-only route inventory for the surface-isolation migration. No route files, URLs, middleware rules, authentication, or deployment settings were changed.

Inspected branch: `chore/app-public-css-modules`  
Inspected commit: `73187345ba3d62572aafe6b4409e9b2f3f7a98f8`  
Source root: `apps/web/src/app`

## 1. Structural inventory

The recursive App Router tree contains 218 route-related files matching `page.tsx`, `layout.tsx`, or `route.ts`.

| Ownership bucket | Files | Classification basis |
|---|---:|---|
| Admin | 138 | `/admin/**`, including Admin login and nested account layout |
| Studio | 29 | Paths guarded by the Studio prefix list in `src/middleware.ts`, excluding the Public-host `/voice-conversion` exception |
| Public | 49 | Remaining page/layout files served by the app host |
| API handlers | 2 | `/api/platform/status` and `/api/v1/admin/auth/[...path]` |
| Total | 218 | Structural count, not a count of unique URL patterns |

This is a first-pass ownership map based on current middleware behavior and path structure. It is not proof that every page's UI dependencies or data access are correctly surface-scoped.

## 2. Host routing ownership

| Host | Intended surface | Current behavior |
|---|---|---|
| `app.musickh.com` | Public | Serves Public routes; redirects Studio-owned prefixes to Studio; redirects `/admin` to Admin; rewrites `/kh/**` for Khmer locale |
| `studio.musickh.com` | Studio | Runs Studio session validation before protected pages; root rewrites to `/dashboard`; legacy `/studio/**` aliases redirect to canonical paths |
| `admin.musickh.com` | Admin | Rewrites `/login` to `/admin/login`; protects `/admin/**` using a separate Admin session and role check |
| Localhost subdomains | Development | `app.localhost`, `studio.localhost`, and `admin.localhost` are partially supported by middleware |

Important route collisions/semantics to preserve:
- `/voice-conversion` is intentionally Public on the app host (rewritten to `/public-voice-conversion`) but is in the Studio protected-prefix list on Studio host.
- `/dashboard` is a Studio route; the app host redirects it to Studio.
- `/create`, `/settings`, `/projects`, `/library`, `/credits`, and similar paths are Studio-owned on the app host even though their filesystem paths are not nested beneath `/studio`.
- `/admin/**` is Admin-owned and redirected to the Admin host from Public/Studio.

## 3. Route families

### Admin
The Admin route tree includes:
- Account and account security: `account/**`
- Admin account/RBAC management: `admin-accounts/**`
- AI management/providers: `ai-management/**`, `ai-providers/**`
- Analytics and finance: `analytics/**`, `finance/**`, `subscriptions/**`
- Backups and infrastructure: `backups/**`, `infrastructure/**`
- Credits, library, users: `credit-management/**`, `library-management/**`, `user-management/**`
- Music engine and operations: `music-engines/**`, `music-ops/**`
- Security, settings, support, Studio management/production.

### Studio
The current Studio route families are:
- `/dashboard/**`, `/create`, `/library`, `/projects/**`, `/playlists`, `/history`, `/trash`
- `/settings/**`, `/profile`, `/credits`, `/subscription`, `/support`
- `/separation`, `/batch`, `/convert-audio`, `/voice-conversion`
- Host aliases under `/studio/**` are handled by middleware, not separate page implementations.

### Public
The Public route families include the landing page and informational/discovery/product pages such as:
- `/`, `/about`, `/features`, `/pricing`, `/discover/**`, `/community`
- Public AI tool/SEO pages such as `/ai-music-generator`, `/lyrics-generator`, `/instrumental-generator`, `/music-remix`, `/music-cover-generator`, `/public-voice-conversion`
- Help/legal pages such as `/help/**`, `/faq`, `/tutorials`, `/documentation`, `/terms`, `/privacy`, `/copyright`
- Authentication entry pages `/login`, `/register`, `/forgot-password`, and `/pending-approval`.

## 4. API route handlers are not surface pages

- `src/app/api/platform/status/route.ts`: read-only runtime status endpoint.
- `src/app/api/v1/admin/auth/[...path]/route.ts`: Admin auth proxy to the Customer API's `/admin/auth/**` endpoint.

Middleware explicitly bypasses `/api/**`. Therefore API handlers and upstream services must enforce their own authentication, authorization, validation, and rate limits. The Admin auth proxy currently forwards cookies/authorization and delegates the Admin auth decision upstream; do not treat the host-based page middleware as protection for this API route.

## 5. Nested layouts and shared root

The tree currently has only:
- `src/app/layout.tsx` — shared Root Layout for all hosts.
- `src/app/admin/account/layout.tsx` — nested Admin account layout.

There are no existing route-group layouts for Public, Studio, or Admin. The shared Root Layout currently mounts ThemeProvider, I18nProvider, ToastProvider, RouteProgressBar, and PlayerProvider around every surface.

## 6. Security and isolation observations requiring follow-up

1. **Host allowlist review:** middleware intentionally rejects unknown production hosts, but its local-host handling accepts any hostname ending in `localhost`. Tighten only after enumerating actual local/dev hostnames and preserving supported workflows.
2. **API authorization review:** `/api/**` bypasses middleware. Review each handler and upstream authorization independently; the Admin auth proxy is not itself an authorization boundary.
3. **Admin proxy methods:** the catch-all proxy currently exports GET, POST, PUT, and DELETE; confirm whether PATCH/OPTIONS are intentionally unsupported before changing.
4. **Admin session separation:** preserve the `__Host-kh_admin_session` / development-only Admin cookie behavior and upstream `role === "admin"` verification. Never fall back to customer `kh_session`.
5. **Studio session separation:** preserve `kh_session` validation against `/auth/me`, callback destinations, no-store responses, and canonical redirects.
6. **Root provider leakage:** public pages currently mount Studio audio PlayerProvider and all global providers. Provider separation should be a separate, tested phase; do not simply remove providers from Root Layout before confirming all route consumers.
7. **Locale/theme coupling:** Root Layout reads locale and theme cookies for all hosts. Verify the intended cookie domain/path and theme ownership before splitting providers or changing cookie attributes.

These are review findings, not confirmed exploitable vulnerabilities. They require targeted tests and API/backend inspection.

## 7. Safe migration order

1. Add explicit surface ownership and dependency-boundary checks without moving routes.
2. Extract surface-specific layouts/providers while retaining a minimal shared Root Layout.
3. Move Public components first with compatibility re-exports; then Studio; then Admin.
4. Migrate CSS component-by-component to CSS Modules and verify reduced-motion, responsive, locale, and theme behavior.
5. Move routes into route groups only after a URL/redirect/auth matrix exists. Route groups must preserve all current URL paths.
6. Consider independent Vercel projects only in a separate approved deployment plan.

## 8. Verification still required

- Run `npm run web:typecheck`, `npm run web:lint`, and `npm run web:build`.
- Add tests for hostname routing, locale rewrites, aliases, callback URLs, session expiry, Admin role denial, and API handler authorization.
- Browser-smoke-test all three hostnames and verify cookies, canonical URLs, metadata, assets, responsive layout, and cross-surface provider/theme isolation.
- Confirm Vercel Preview reaches Ready and test it before merge.
- No production merge or deployment is authorized by this inventory.
