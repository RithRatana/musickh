# MusicKH AI Studio Navigation

## Source of truth

Studio navigation is published by the existing database-backed `/api/v1/studio/navigation` endpoint. The frontend `AppShell` renders that access-filtered tree; ordinary users cannot edit it. Admin editing remains isolated to the Admin Console navigation manager.

## Approved sidebar presentation

The approved user-facing structure is defined in [`apps/web/src/lib/studio-navigation-config.ts`](../apps/web/src/lib/studio-navigation-config.ts) and rendered by `AppShell`:

1. Main — Home
2. AI Studio — AI Music Generator, AI Lyrics Generator, AI Voice Studio, AI Cover Generator, AI Audio Tools
3. My Library — All Songs, Projects, Favorites, Recently Played, My Playlists
4. Account — Credits & Usage, Subscription
5. Preferences — Settings, Help & Support

The public `/studio/*` paths are aliases only. `apps/web/src/middleware.ts` redirects them to the existing guarded implementations, so there is no duplicate page or API tree. The backend navigation response continues to provide status, visibility, role, plan, and feature metadata; the approved configuration controls the presentation structure.

The default registry contains the requested 15 entries:

- Home
- Create Music: AI Music Generator, Lyrics to Song, Instrumental Generator, Song Extension, Music Remix, AI Cover Generator
- My Music: All Songs, Projects, Favorites, Recently Played
- My Playlists
- Account: Credits & Usage, Subscription, Settings

Routes are server-checked through `/studio/navigation/check-access`; hidden, disabled, maintenance, and coming-soon entries are not treated as operational links.

## Studio shell

`apps/web/src/components/AppShell.tsx` owns the reusable user-facing shell: responsive sidebar, active route highlighting, breadcrumbs, keyboard search (`Ctrl/Cmd+K`), credits, locale switcher, notification dropdown, profile menu, loading/error states, and the server-side route access guard.

`apps/web/src/components/AudioPlayer.tsx` is mounted by the root layout provider, so one player instance and its queue survive Studio route navigation. It accepts real generated audio URLs from existing library/generation flows.

## Backend boundaries

- Notifications use the existing `/users/notifications` endpoint.
- Navigation and feature access use the existing Studio navigation and runtime configuration endpoints.
- Generation status remains authoritative in `/jobs/history`; the existing Queue page handles polling and cancellation.
- No database schema, migration, credentials, or production record was changed.

## Current route mapping

`/studio` → `/`, `/studio/create` → `/create`, `/studio/lyrics` → `/dashboard/lyrics-studio`, `/studio/voice-studio` → `/dashboard/voice-studio`, `/studio/cover` → `/dashboard/cover-art-studio`, `/studio/audio-tools` → `/separation`, `/studio/songs` → `/library`, `/studio/projects` → `/projects`, `/studio/favorites` → `/library?filter=favorites`, `/studio/recently-played` → `/history`, `/studio/playlists` → `/playlists`, `/studio/credits` → `/credits`, `/studio/subscription` → `/subscription`, `/studio/settings` → `/settings`, and `/studio/help` → `/support`.

## Known partial behavior

Song Extension, Music Remix, and My Playlists are intentionally rendered from the registry as Coming Soon where their backend workflows are not enabled. They are not fake routes. Artwork falls back to a deterministic visual treatment when a track has no artwork URL; generated audio itself is never replaced with sample audio.

## Verification

- `npm run typecheck`: PASS
- `npm run lint`: PASS
- `npx next build --webpack`: PASS (196 static/dynamic routes compiled)
- Default `npm run build`: BLOCKED by the environment's Turbopack internal port-binding restriction; the Webpack production build succeeds.
- Browser interaction tests: not available in the current workspace; route/auth behavior remains enforced by the existing middleware and AppShell guards.
