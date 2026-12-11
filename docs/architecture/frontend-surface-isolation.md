# Frontend Surface Isolation Plan

Status: Audit and migration plan. No route, authentication, API, database, or deployment behavior is changed by this document.

## 1. Objective

Keep the existing production Next.js application and progressively isolate the three host-based surfaces:

- Public: `app.musickh.com`
- Studio: `studio.musickh.com`
- Admin: `admin.musickh.com`

A change owned by one surface must not unintentionally change another surface's layout, CSS, client state, providers, navigation, authentication, or release behavior.

This plan does not authorize a technology replacement, backend migration, production deployment, or database change.

## 2. Verified repository observations

Inspected on branch `chore/app-public-css-modules`:

- All three surfaces currently live in the same Next.js application at `apps/web`.
- Routes are currently mixed under `apps/web/src/app`; examples include public pages, Studio pages such as `dashboard`, `library`, `projects`, and Admin routes under `admin`.
- `apps/web/src/app/layout.tsx` is a shared Root Layout. It imports `./globals.css` and mounts ThemeProvider, I18nProvider, ToastProvider, RouteProgressBar, and PlayerProvider around all route children.
- `apps/web/src/middleware.ts` uses the request hostname to route the three hosts and performs Studio session validation and an independent Admin session/role validation. These guards are security-sensitive and must not be weakened or bypassed.
- `apps/web/src/components` contains top-level Admin, Studio and shared components alongside `admin/`, `studio/`, and `public/` directories. The ownership boundary is therefore incomplete.
- The current `globals.css` is shared. Global selectors, root tokens, typography, animation and reduced-motion rules can affect multiple surfaces.
- The current Next.js application is a shared deployment target in the existing Vercel project. Separate subdomains do not by themselves provide independent build/deployment boundaries.
- A recursive source-tree inventory found 218 App Router route/layout/handler files under `apps/web/src/app`; 139 are within the `/admin` route tree. Route groups `(public)`, `(studio)`, `(admin)` do not currently exist. This count is structural inventory, not a classification of every route by hostname.

## 3. Target frontend organization

This is the target organization, not a claim that all directories already exist:

```text
apps/web/src/
├── app/
│   ├── (public)/                 # Public host route group; URLs remain unchanged
│   ├── (studio)/                 # Studio host route group; URLs remain unchanged
│   ├── (admin)/                  # Admin host route group; URLs remain unchanged
│   ├── api/                      # Existing Next route handlers only, ownership documented
│   ├── layout.tsx                # Minimal document/root boundary only
│   └── globals.css               # Reset + tokens only; no surface component selectors
├── surfaces/
│   ├── public/
│   │   ├── components/
│   │   ├── layouts/
│   │   ├── providers/
│   │   ├── styles/
│   │   ├── services/
│   │   └── types/
│   ├── studio/
│   │   ├── components/
│   │   ├── layouts/
│   │   ├── providers/
│   │   ├── styles/
│   │   ├── services/
│   │   └── types/
│   └── admin/
│       ├── components/
│       ├── layouts/
│       ├── providers/
│       ├── styles/
│       ├── services/
│       └── types/
├── shared/
│   ├── components/               # Truly neutral components only
│   ├── providers/                # Only providers proven safe across surfaces
│   ├── hooks/
│   ├── lib/
│   ├── types/
│   └── styles/                   # Design tokens and CSS reset only
└── middleware.ts                 # Thin host dispatcher + security boundary
```

Every UI component should be colocated in its own folder with its TSX, CSS Module, tests and barrel export. Shared code must be intentionally promoted to `shared/`; surface-specific code must not import from another surface.

## 4. Isolation rules

### CSS
- Surface styles use CSS Modules by default.
- No broad surface selectors on `html`, `body`, `:root`, or generic element selectors outside the minimal reset/tokens.
- Surface theme values are scoped beneath explicit root attributes such as `[data-surface="public"]`, `[data-surface="studio"]`, and `[data-surface="admin"]` where global tokens are unavoidable.
- CSS custom properties are namespaced by surface unless they are truly universal.
- Preserve reduced-motion, focus, contrast, responsive and dark/light behavior during each migration.
- Do not remove a global selector until every consumer and override has been identified and tested.

### Layout and providers
- Root Layout should own only document metadata, fonts, reset, and the minimum cross-surface infrastructure.
- Each route group owns its own layout and only mounts the providers it needs.
- Audio Player, Studio state, Admin state, toast/notification state and theme state must be surface-scoped unless a verified cross-surface use case requires sharing.
- Avoid mounting Admin or Studio providers on public pages.

### Imports and dependency direction
- Allowed: surface -> its own modules; surface -> neutral shared modules.
- Forbidden: Public -> Studio/Admin; Studio -> Admin; Admin -> Studio.
- Shared modules must not import from `surfaces/*`.
- Enforce these boundaries with ESLint restrictions or a dependency-boundary check after inventorying existing imports.

### Host routing and authentication
- Keep host ownership explicit: app host serves Public; studio host serves Studio; admin host serves Admin.
- Preserve current URLs, redirects, aliases, locale handling and callback behavior.
- Keep customer `user` authentication separate from Admin `admin` authentication and cookies.
- Admin must continue to require its own Admin session and server-verified role. Never fall back to a customer session.
- Do not rely on client-side redirects as an authorization control.
- Do not change backend endpoints, role semantics, database ownership or session cookie policy in a frontend refactor.

## 5. Incremental migration phases

1. **Inventory and baseline**
   - Enumerate every App Router route, layout, page, route handler and middleware branch.
   - Map each route to exactly one host/surface.
   - Map provider usage and all CSS selectors to their consumers.
   - Record existing public URLs, redirects, cookies, API calls and metadata.
   - Capture current build, lint, typecheck and browser regression baselines.

2. **Establish boundaries without moving routes**
   - Create surface-owned component/service/style entry points.
   - Add import-boundary rules with a temporary allowlist for legacy files.
   - Move only verified Public components first, then Studio, then Admin.
   - Preserve compatibility re-exports during migration.

3. **Provider and CSS isolation**
   - Reduce Root Layout to minimum shared concerns.
   - Introduce surface layouts and mount providers only where needed.
   - Migrate global component selectors to CSS Modules one component at a time.
   - Keep reset, typography foundations and genuinely shared tokens global.
   - Add regression tests for theme, locale, focus and reduced motion.

4. **Route-group migration**
   - Move routes into route groups while preserving URL paths.
   - Do not change route semantics, middleware order, authentication behavior or API handlers as part of a file move.
   - Validate every host against a route/redirect matrix before merging.

5. **Deployment isolation decision**
   - The three hostnames currently share one Next.js project/deployment.
   - First achieve code/runtime surface isolation within the existing deployment.
   - Only propose three independently deployed Next.js apps if separate release cadence, failure domains or scaling requirements justify it.
   - Any Vercel project/domain/build-root changes require a separate deployment plan and explicit approval.

## 6. Required verification gates

- TypeScript: `npm run web:typecheck`
- ESLint: `npm run web:lint`
- Next.js production build: `npm run web:build`
- Unit and integration tests for host routing, middleware, provider mounting and CSS behavior.
- Host matrix: Public, Studio and Admin production-like hostnames plus local subdomains.
- Authentication matrix: unauthenticated, customer user, pending customer, Admin, invalid/expired sessions.
- Cross-surface regression: changing Public theme/styles must not change Studio/Admin; Studio navigation/player state must not leak to Public/Admin; Admin theme/navigation must not leak to Public/Studio.
- Verify API calls, cookies, callback URLs, locale prefixes, canonical URLs, metadata and static assets.
- Preview deployment and browser smoke tests must pass before merge.
- Production remains untouched until separately approved.

## 7. Explicit non-goals

- No rewrite of the application.
- No migration of Admin from Java/Spring Boot to FastAPI.
- No merging of customer and Admin databases, authentication or roles.
- No payment activation or payment implementation.
- No destructive schema changes.
- No production deployment or merge as part of the audit/plan.
