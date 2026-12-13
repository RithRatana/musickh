# Studio Page Specification Mapping

The requested Studio specification is mapped to the existing host-based Studio application. The canonical Studio home is `/` on `studio.musickh.com` (implemented by `src/app/dashboard/page.tsx`); `/dashboard` is the internal route. Creating a second `/studio/*` page tree would duplicate working routes and bypass the repository's host boundary.

| Requested page | Canonical route | Current status |
| --- | --- | --- |
| Home | `/` → `/dashboard` | PARTIAL: real generator, songs, jobs, projects/credits/subscription/notification summary now shown |
| AI Music Generator | `/create` | PARTIAL: real job and credit lifecycle; local GPU inference may be mock/unconfigured |
| Lyrics to Song | `/dashboard/lyrics-studio` | PARTIAL: editor/export and handoff; no backend lyrics AI endpoint |
| Instrumental | `/create?mode=instrumental` | PARTIAL: real music job mode; no dedicated engine capability editor |
| Song Extension | `/song-extension` | BLOCKED: no extension job API/engine |
| Music Remix | `/music-remix` | BLOCKED: no remix job API/engine |
| AI Cover | `/dashboard/voice-studio/song-conversion` | PARTIAL: authorized RVC conversion; cover-art upload is separate |
| All Songs | `/library` | PASS for existing library actions |
| Projects | `/projects` | PASS for owner-scoped CRUD |
| Favorites | `/library?filter=favorites` | PASS using song favorite records |
| Recently Played | `/history` | PARTIAL: generation history exists; dedicated playback-history persistence is not present |
| My Playlists | `/playlists` | BLOCKED/PARTIAL: no playlist backend contract |
| Credits & Usage | `/credits` | PASS for server ledger and usage history |
| Subscription | `/subscription` | PARTIAL: reads plans/current subscription; checkout and billing are Not Configured |
| Settings | `/settings` | PARTIAL: profile, language/theme, password; sessions/privacy/deletion workflows are not complete |

All protected canonical routes are guarded by `middleware.ts`, `AppShell`, and backend ownership/access checks.
