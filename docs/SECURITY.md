# MusicKH AI — Security Architecture & Controls

## 1. Authentication, Cross-Subdomain Cookies & Admin Isolation
- Passwords hashed with **Argon2** (`argon2-cffi`).
- Signed JWT access tokens (`PyJWT`) + database-tracked `sessions` table with revocation support.
- **User Sessions (`kh_session`)**: `HttpOnly`, `Secure=true`, `SameSite=Lax`, `Domain=.musickh.com` (via `USER_COOKIE_DOMAIN`) so users authenticating on `https://app.musickh.com` transition smoothly to `https://studio.musickh.com` **without passing tokens in URL query parameters**.
- **Admin Sessions (`kh_admin_session`)**: **Host-only cookie** (`Domain` omitted), `HttpOnly`, `Secure=true`, `SameSite=Strict` on `https://admin.musickh.com` with independent `require_admin` (`user.role == "admin"`) checks. Admin cookies are never shared with `app.musickh.com` or `studio.musickh.com`.
- **Java Admin first-login MFA**: A valid password with mandatory MFA not yet enrolled creates a 10-minute enrollment-only session. It can access only the MFA enrollment and verification endpoints; successful TOTP verification promotes it to the normal Admin session. Other protected routes remain unavailable until promotion.
- **Open Redirect Prevention**: `isAllowedRedirectUrl()` in `apps/web/src/lib/site-url.ts` strictly allows only relative paths and official `musickh.com` origins.

## 2. CSRF, CORS & Rate Limiting
- State-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) require `X-CSRF-Token` validated against `CSRF_SECRET_KEY`.
- Strict `CORS_ORIGINS` allowlist (no wildcard `*` with credentials).
- Per-IP and per-user rate limiting enforced in `apps/api/app/core/rate_limit.py`.

## 3. Data Isolation & Job Ownership
- Every song, project, uploaded file, generated file, and AI job record is scoped by `user_id`.
- API endpoints verify `record.user_id == current_user.id` before reading, cancelling, retrying, toggling visibility, or issuing signed download URLs.

## 4. Private Storage (Cloudflare R2) & Upload Validation
- R2 buckets (`musickh-ai-media-private`, `musickh-ai-media-preview`) are **private by default**.
- All downloads use short-lived S3v4 presigned URLs (`SIGNED_URL_EXPIRE_SECONDS=900`).
- Uploads are validated by MIME type, extension, and size limit (`50 MB` audio, `10 MB` cover images) in both `apps/web/src/lib/platform/types.ts` and `apps/api`.
- Object keys are sanitized and namespaced under `users/{userId}/{category}/{uuid}.{ext}` with path-traversal rejection (`..` and leading `/` blocked).

## 5. Authorized Voice Conversion Safeguards
- Only active, licensed voice models in `voice_models` are selectable.
- Full-song voice conversion requires explicit `voice_authorization_confirmed` and `original_audio_rights_confirmed` attestations recorded in `voice_model_authorizations` with timestamp and IP.
- Built-in abuse reporting (`abuse_reports`) lets users flag unauthorized voice use.

## 6. Secrets Management & Audit Logging
- Secrets (`DATABASE_URL`, `R2_SECRET_ACCESS_KEY`, `RUNPOD_API_KEY`, `SECRET_KEY`, `GPU_WORKER_SHARED_SECRET`) are stored exclusively in `wrangler secret put` (Phase 1) or server `.env` (Phase 2)—never in client bundles or logs.
- Sensitive actions (login, registration, voice conversion submission, credit adjustments, admin actions, abuse reports) are recorded in `audit_logs`.
- Error responses sanitize internal stack traces and never leak credentials.
