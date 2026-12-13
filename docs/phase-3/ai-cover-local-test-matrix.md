# AI Song Cover — Local Test Matrix

Date: 2026-12-03

| Area | Test/check | Result | Evidence or limitation |
|---|---|---|---|
| Frontend | ESLint | PASS | `apps/web`: `npm run lint` completed without errors |
| Frontend | TypeScript | PASS | `apps/web`: `npm run typecheck` completed without errors |
| Frontend | Browser upload-to-preview flow | NOT TESTED | No browser automation was run in this read-only audit |
| Frontend | KH/EN live switch | NOT TESTED | Static localization branches inspected; no browser session executed |
| Routing | Canonical dashboard route references | PASS | References use `/dashboard/song-conversion`; middleware rewrite is authenticated |
| Routing | Duplicate dashboard page check | PASS | No `apps/web/src/app/dashboard/song-conversion/page.tsx` file exists |
| API | Python syntax compilation | PASS | Song conversion, storage, GPU manager, worker, RVC and Demucs modules compiled |
| API | Previously failing official-tools route test | PASS | Updated to `/dashboard/song-conversion` |
| API | Full API pytest suite | PASS | 69 passed after the canonical-route test update |
| Python services | Common + voice-conversion pytest | PASS | 10 passed, 1 warning |
| Upload | Validation/ownership/metadata static audit | PASS | Auth, CSRF, MIME/magic bytes, size, duration, quality and ownership paths present |
| Consent | Rights and voice authorization static audit | PASS | Both confirmations are required before job creation |
| Jobs | Idempotency/cancel/retry static audit | PASS | API and queue lifecycle paths present; no live job was created |
| Credits | Debit/refund static audit | PASS | Debit on creation; refund on cancellation/failure paths present |
| Storage | Local signed URL encoding/verification | PASS | Added coverage for reserved characters, HMAC verification and path traversal rejection |
| Storage | R2 private/signed URL external check | BLOCKED | No production credentials or external storage access used |
| Worker | Mock Song Cover fail-closed | PASS | API rejects mock/provider mode; full-song worker rejects mock mode |
| Worker | `/health` + `/ready` gate | PASS | GPU manager requires both responses and `ready: true` |
| Worker | Authenticated heartbeat | NOT TESTED | No real worker endpoint or Admin session was used |
| Worker | Real RVC inference | BLOCKED | No GPU worker/model weights; prohibited by audit scope |
| Worker | Real Demucs inference | BLOCKED | No GPU worker/model weights; prohibited by audit scope |
| Worker | Real final mix/preview/download | BLOCKED | Requires successful real separation and conversion first |
| Build | Production build | NOT RUN | Static checks were sufficient for this read-only audit; no deployment was performed |

Warnings observed were dependency deprecation warnings only; no secrets or
private configuration values were printed.
