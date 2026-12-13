# Studio API Integration Audit

The live browser-facing Studio API is the existing FastAPI compatibility layer at `/api/v1/*`; Java services are the target architecture but are not currently wired as the frontend upstream. Browser code does not call Python services directly.

| Capability | Existing endpoint(s) | Result |
| --- | --- | --- |
| Auth/profile | `/auth/me`, `/users/profile`, `/users/change-password` | PASS |
| Navigation/access | `/studio/navigation`, `/studio/navigation/check-access` | PASS |
| Runtime/plan read | `/studio/runtime-config`, `/studio/plans` | PASS / billing read-only |
| Music jobs | `POST /jobs/music`, `GET /jobs/history`, cancel/retry | PASS lifecycle; inference depends on configured worker |
| RVC conversion | `/song-conversion/*` | PASS with consent/ownership guards; worker may be unavailable |
| Separation | `POST /jobs/separation` | PASS lifecycle; worker may be unavailable |
| Library/download | `/library/songs`, song PATCH/DELETE, authorized download | PASS |
| Projects | `/projects` CRUD | PASS |
| Credits | `/users/credits` | PASS server ledger |
| Notifications | `/users/notifications`, mark-read | PASS |
| Subscriptions | `/studio/plans` | PARTIAL: no customer checkout/renewal API |
| Lyrics AI, remix, extension, playlists, playback history | No authoritative endpoint | BLOCKED |

No duplicate API or orchestration system was added.
