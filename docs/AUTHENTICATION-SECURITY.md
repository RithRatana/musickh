# MusicKH AI — Authentication & Security Architecture

## 1. Cross-Subdomain Authentication Model

MusicKH AI strictly separates **User Studio sessions** from **Admin Console sessions**:

| Cookie | Scope | Flags | Purpose |
|---|---|---|---|
| `kh_session` | `Domain=.musickh.com` (prod), host-only (dev) | `HttpOnly`, `Secure` (prod), `SameSite=Lax`, `Path=/` | Shared between `app.musickh.com` (login/register) and `studio.musickh.com` (authenticated workspace) |
| `kh_admin_session` | **Host-only** (`Domain=None`) on `admin.musickh.com` | `HttpOnly`, `Secure` (prod), `SameSite=Strict/Lax`, `Path=/` | Isolated strictly to `admin.musickh.com`; never readable by `app.` or `studio.` |
| `kh_locale` | `Domain=.musickh.com` (prod) | `SameSite=Lax`, `Path=/` | Non-sensitive KH/EN UI preference |

**Strict Prohibitions:**
- Never store session tokens or JWTs in `localStorage` or `sessionStorage`.
- Never pass session tokens or access tokens in URL query parameters.
- Never rely on frontend-only route guards.

## 2. Server-Side Session Lifecycle & Enforcement

1. **Login (`POST /api/v1/auth/login`):**
   - Verifies Argon2id password hash (`apps/api/app/core/security.py`).
   - Prevents **session fixation** by revoking any pre-existing session cookie before issuing a new cryptographically random token stored as a SHA-256 hash (`hash_token`) in PostgreSQL `user_sessions`.
   - Sets `kh_session` (or `kh_admin_session` when authenticating on the admin host).
2. **Route Protection (`apps/web/src/middleware.ts`):**
   - Intercepts **every** Studio route (`/dashboard`, `/create`, `/library`, `/separation`, `/batch`, `/history`, `/settings`, `/profile`, `/projects`, `/voice-conversion`, `/convert-audio`, and `studio.musickh.com/`).
   - Calls `GET /api/v1/auth/me` server-side with the incoming cookie; redirects unauthenticated visitors to `https://app.musickh.com/login?callbackUrl=<encoded-studio-url>`.
   - Intercepts `/admin*` and requires a valid session where `role === "admin"`.
   - Applies `Cache-Control: no-store, no-cache, must-revalidate, private`, `Pragma: no-cache`, and `Expires: 0` on all protected responses so browser Back navigation cannot expose cached content after logout.
3. **Logout (`POST /api/v1/auth/logout`):**
   - Revokes the session row in PostgreSQL (`revoked_at = now`).
   - Clears `kh_session` / `kh_admin_session` cookies and redirects to `https://app.musickh.com/`.

## 3. Open-Redirect & CSRF Protection

- **Open Redirect Protection:** `resolveSafeStudioCallback()` in `apps/web/src/lib/site-url.ts` validates `callbackUrl` strictly against `https://studio.musickh.com` (or `studio.localhost` in dev) and known Studio path prefixes. External domains, `//evil.com`, and `javascript:` URLs are rejected and fall back to `/dashboard`.
- **CSRF Protection:**
  - `SameSite=Lax` cookies + strict `CORS_ORIGINS` allowlist (`allow_credentials=True` only for explicit `musickh.com` origins).
  - Double-submit HMAC CSRF token helpers (`generate_csrf_token` / `verify_csrf_token`) in `apps/api/app/core/security.py` and `X-CSRF-Token` allowed header in FastAPI CORS.

## 4. RBAC, Admin MFA & Audit Logging

- **RBAC:** Enforced on every FastAPI endpoint via `get_current_user` and `require_admin` dependencies (`apps/api/app/api/v1/deps.py`).
- **Audit Logging:** Security-sensitive actions (login, role/credit updates, voice model changes, admin operations) are persisted to `audit_logs` via `apps/api/app/services/audit.py`.
- **Admin MFA (Phase 2 Requirement):**
  - Phase 1: Protect `admin.musickh.com` with Cloudflare Access (Zero Trust email OTP / hardware key) in front of the Admin Console for immediate MFA at the edge without delaying trial launch.
  - Phase 2: Add native TOTP MFA enrollment & recovery codes in PostgreSQL for all `role=admin` accounts.

## 5. Rate Limiting, Security Headers & Webhook Verification

- **Rate Limiting:** `apps/api/app/main.py` enforces sliding-window IP rate limits (`30 req/min` on `/api/v1/auth/*`, `180 req/min` on other routes) and returns `429 Too Many Requests` + `X-RateLimit-Remaining`.
- **HTTP Security Headers:** Every API response sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`.
- **Webhook Signature Verification:** `sign_webhook_payload()` and `verify_webhook_signature()` in `apps/api/app/core/security.py` implement constant-time HMAC-SHA256 verification over `{timestamp}.{payload}` with a 300-second replay window for RunPod job callbacks and future billing webhooks.
- **No Secrets in Frontend Bundles:** Only `NEXT_PUBLIC_*` non-secret URLs/names are exposed to the browser; `DATABASE_URL`, `SECRET_KEY`, `R2_SECRET_ACCESS_KEY`, `RUNPOD_API_KEY`, and `GPU_WORKER_SHARED_SECRET` are strictly server/Worker secrets.
