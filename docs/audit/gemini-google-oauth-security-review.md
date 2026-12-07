# MusicKH AI — Google OAuth 2.0 / OIDC Architecture & Security Cross-Review

**Reviewer Role:** Principal OAuth 2.0 / OpenID Connect Security Architect  
**Date:** 2026-12-03  
**Mode:** READ-ONLY Security Cross-Review (zero source code, env vars, or cloud settings modified)

---

## 0. Evidence Classification Legend
- **[VERIFIED FACT]** — Directly confirmed in repository source code (`apps/api`, `apps/web`).
- **[ASSUMPTION]** — Inferred from target production topology (`app.musickh.com`, `studio.musickh.com`, `api.musickh.com`, `admin.musickh.com`).
- **[RECOMMENDATION]** — Concrete engineering/security requirement for implementation.
- **[UNRESOLVED QUESTION]** — Architectural/product decision required before production cutover.

---

## 1. Architecture Review (Addressing All 13 Critical Questions)

### Q1. Sharing One Google OAuth Client Between Public Web and Studio
- **[VERIFIED FACT]:** `apps/api/app/core/config.py:52-53` defines a single `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` pair; Admin (`admin.musickh.com`) does not use Google OAuth.
- **[RECOMMENDATION]:** **YES — sharing one confidential Web OAuth client for Public Web (`app.musickh.com`) and Studio (`studio.musickh.com`) is appropriate** because both represent the same customer identity boundary (`role="user"`) and authenticate through the same backend callback (`api.musickh.com`). Never share this client with Admin Console (`admin.musickh.com`).

### Q2. Should OAuth Initiation Be Allowed on Both Public Web and Studio?
- **[VERIFIED FACT]:** Both `/login` and `/register` (`apps/web/src/app/login/page.tsx:142`, `register/page.tsx:190`) can be visited on `studio.localhost:3000` (local) or `app.musickh.com` (prod).
- **[RECOMMENDATION]:** Allow initiation from both Public Web and Studio login/register pages, **provided** both navigate through the same backend `/api/v1/auth/oauth/google/start` endpoint with an optional allowlisted relative `callbackUrl` (validated strictly against Studio paths only; never arbitrary external URLs).

### Q3. Safest Way to Return Users to Studio After FastAPI Completes OAuth
- **[RECOMMENDATION]:** Use **server-side HttpOnly session cookie issuance + `302/303` redirect to Studio** (never pass JWTs, access tokens, or refresh tokens in URL query parameters or `#fragment` hashes, which leak via browser history, `Referer` headers, and server logs).
  - If `user` is `APPROVED`: redirect to `https://studio.musickh.com{safe_callback_path}` (local: `http://studio.localhost:3000{safe_callback_path}`).
  - If `user` is `PENDING_APPROVAL`: redirect to a dedicated `/pending-approval` page on Studio (still issuing a restricted session or non-privileged status page without allowing AI execution).

### Q4. Where Should OAuth `state` (and PKCE `code_verifier` + `nonce`) Be Stored?
- **[VERIFIED FACT]:** `apps/api/app/api/v1/auth.py:294` currently generates `state = secrets.token_urlsafe(24)` and discards it (never stored or verified).
- **[RECOMMENDATION]:** Use **dual-bound storage (Server-side Redis with 10-minute TTL + HttpOnly signed browser cookie binding)**:
  1. Store `{code_verifier, nonce, callback_path, created_at}` in Redis under `oauth:state:{state}` (with single-use `GETDEL` atomic consumption to prevent replay; PostgreSQL fallback if Redis is unavailable).
  2. Set a short-lived `HttpOnly; SameSite=Lax; Max-Age=600` cookie `kh_oauth_state` containing an HMAC-signed binding to `state` (prevents Login CSRF where an attacker tricks a victim into clicking an attacker's callback URL).

### Q5. How Should PKCE Be Implemented?
- **[RECOMMENDATION]:** Even though FastAPI is a confidential client (using `client_secret`), **implement OAuth 2.1 PKCE (`S256`)**:
  - In `/start`: generate 32+ byte `code_verifier`, compute `code_challenge = BASE64URL(SHA256(code_verifier))`, send `code_challenge` and `code_challenge_method=S256` to Google.
  - In `/callback`: include `code_verifier` in the server-to-server `POST https://oauth2.googleapis.com/token` exchange.

### Q6. How Should Google ID Tokens Be Verified?
- **[RECOMMENDATION]:** Do **not** trust unverified JWT payloads or `/userinfo` alone without validating the `id_token` returned from the token endpoint:
  1. Verify RS256 cryptographic signature against Google's JWKS (`https://www.googleapis.com/oauth2/v3/certs`, cached with `Cache-Control` / `google-auth` `id_token.verify_oauth2_token`).
  2. Verify `iss` is strictly `"https://accounts.google.com"` or `"accounts.google.com"`.
  3. Verify `aud == settings.GOOGLE_CLIENT_ID`.
  4. Verify `exp` (not expired) and `iat`.
  5. Verify `nonce` matches the single-use `nonce` stored in `oauth:state:{state}`.
  6. Require `email_verified === True`; reject unverified Google emails with `403`.

### Q7. Account Linking & Duplicate Email Handling
- **[VERIFIED FACT]:** `apps/api/app/models/all_models.py:69-77` ALREADY has an `Account` table with `UniqueConstraint("provider", "provider_account_id", name="uq_accounts_provider_id")`.
- **[RECOMMENDATION]:**
  1. **Primary lookup:** Always look up by `(provider="google", provider_account_id=claims["sub"])` in `accounts`. Never rely on email as the primary identifier (`sub` is immutable; emails can change).
  2. **Admin email collision guard:** If the Google email matches any `User` with `role="admin"`, **REJECT immediately** (`403`, generic error) — never auto-link or log into an Admin account via Google OAuth.
  3. **Existing customer email collision (`role="user"`):**
     - **Safest default (prevents pre-account-takeover):** Do NOT silently auto-link an unverified password account. Only link if `claims["email_verified"] is True` AND either (a) the existing password account is already `is_verified=True` (with audit log + email notification), OR (b) require the user to sign in once with their password and explicitly link Google from Settings.
  4. **New user creation:** Create `User(role="user", is_verified=True, approval_status="PENDING_APPROVAL", password_hash=unusable_random_hash)` + `Account(provider="google", provider_account_id=sub)` + `UserProfile`.

### Q8 & Q9. Session Cookies, Domains, SameSite, Secure, HttpOnly, CORS
- **[VERIFIED FACT]:** `apps/api/app/api/v1/auth.py:80-102` sets:
  - User cookie: `kh_session` (`HttpOnly`, `Secure=COOKIE_SECURE`, `SameSite=lax`, `Domain=USER_COOKIE_DOMAIN` when set).
  - Admin cookie: `kh_admin_session` (host-only `domain=None`, `SameSite=strict` when `COOKIE_SECURE=true`).
- **[RECOMMENDATION]:**
  - **Production:** `kh_session` MUST be `HttpOnly; Secure; SameSite=Lax; Path=/; Domain=.musickh.com` so `api.musickh.com` can set the cookie during `/callback` and the browser sends it to `studio.musickh.com` and `app.musickh.com`.
    - *Note:* `Domain=.musickh.com` will also be transmitted to `admin.musickh.com`; Admin endpoints MUST continue to strictly ignore `kh_session` and require host-only `__Host-kh_admin_session` (already enforced in `middleware.ts` and `admin_auth.py`).
  - **Local Development (CRITICAL TRAP — see Q13 below):** Because `USER_COOKIE_DOMAIN=""` locally, `localhost:8000` CANNOT set a cookie for `studio.localhost:3000`! In local dev, route `/start` and `/callback` through the Next.js proxy on `http://studio.localhost:3000/api/v1/auth/oauth/google/*` so `kh_session` is set directly on `studio.localhost`!
  - **CORS:** Keep `allow_credentials=True` with explicit allowlist (`app.musickh.com`, `studio.musickh.com`, `admin.musickh.com` in prod; `localhost:3000`, `studio.localhost:3000`, `admin.localhost:3000` locally). Never use `*`.

### Q10. Preventing CSRF, Open Redirect, Replay & Session Fixation
- **Login CSRF:** Bind `state` to an HttpOnly cookie (`kh_oauth_state`) checked on `/callback`.
- **Open Redirect:** Only accept relative Studio paths validated by an allowlist (mirroring `resolveSafeStudioCallback` in `apps/web/src/lib/site-url.ts:158-210`); reject `//`, `http://`, `https://`, `javascript:`.
- **Replay:** Atomically delete `oauth:state:{state}` on first callback (`GETDEL`) so codes/states can never be replayed.
- **Session Fixation:** Always create a brand-new `SessionRecord` UUID + fresh token on OAuth callback; never reuse a pre-existing session ID.

### Q11. Enforcing `PENDING_APPROVAL` and `APPROVED` Account States
- **[VERIFIED FACT]:** `apps/api/app/models/all_models.py` currently has `User.is_active: bool` and `User.is_verified: bool`, **NOT** an `approval_status` column (`PENDING_APPROVAL` / `APPROVED`).
- **[RECOMMENDATION]:** Before enabling Google OAuth in production:
  1. Add an additive DB migration for `users.approval_status` (`PENDING_APPROVAL` default for new signups; existing active users backfilled as `APPROVED`).
  2. Enforce `require_approved_user` server-side on every protected AI/Studio execution endpoint (`/jobs/*`, `/audio-dsp/*`, `/song-conversion/*`, `/library/upload`).
  3. Redirect `PENDING_APPROVAL` users after OAuth callback to `/pending-approval` (read-only status page).

### Q12. Handling Google Login Cancellation or Failure
- **[RECOMMENDATION]:** When Google returns `?error=access_denied` (user cancelled) or token exchange fails:
  - Do **not** return raw stack traces or leak Google error payloads.
  - Record a sanitized `AuditLog` event (`auth.oauth.failed`, error code only — never log `code`, `id_token`, or `access_token`).
  - Redirect cleanly to `{login_origin}/login?oauth_error=cancelled` or `oauth_error=failed` and display a localized EN/KH banner.

### Q13. Issues with Proposed `API_PUBLIC_URL` & Callback Configuration
- **[VERIFIED FACT / CRITICAL ISSUE #1 — Local Dev Cookie Mismatch]:**
  - Proposed dev callback `http://localhost:8000/api/v1/auth/oauth/google/callback` sets `kh_session` on host **`localhost`**, whereas User Studio runs on **`studio.localhost:3000`**. Browsers treat `localhost` and `studio.localhost` as distinct hosts for host-only cookies, so redirecting to `http://studio.localhost:3000/` will **drop the cookie and loop back to `/login`**!
  - **Fix:** In local dev, initiate and handle callback via the Next.js rewrite proxy (`http://studio.localhost:3000/api/v1/auth/oauth/google/callback`) OR register both `http://studio.localhost:3000/api/v1/auth/oauth/google/callback` and `http://localhost:8000/api/v1/auth/oauth/google/callback` in Google Cloud Console and use the Studio origin in local dev!
- **[ISSUE #2 — Frontend `login/page.tsx` Hardcodes `NEXT_PUBLIC_API_URL`]:**
  - `apps/web/src/app/login/page.tsx:142` navigates directly to `http://localhost:8000/api/v1/auth/oauth/google/start`, bypassing the same-origin `/api/v1` proxy on `studio.localhost:3000`. On localhost, it should navigate to `/api/v1/auth/oauth/google/start` so `kh_oauth_state` and `kh_session` stay on `studio.localhost`!
- **[ISSUE #3 — Production `api.musickh.com` Readiness]:**
  - `apps/web/src/lib/site-url.ts:35` currently lists `api.musickh.com` as `reserved_future` (Phase 2). If `api.musickh.com` is not yet live in Cloudflare/DNS in production, `API_PUBLIC_URL` must point to the actually deployed HTTPS origin (e.g. `https://app.musickh.com` if `/api/v1/*` is proxied there) — otherwise Google will redirect to an unreachable hostname.

---

## 2. Security Risk Assessment

| # | Risk | Severity | Current Status in Repo | Mitigation |
| :---: | :--- | :---: | :--- | :--- |
| 1 | **Missing `/oauth/google/callback` & unvalidated `state`** | **CRITICAL** | `auth.py:294` discards `state`; callback route absent (`404`) | Implement `/callback` with Redis `GETDEL` single-use `state` + HttpOnly `kh_oauth_state` cookie binding. |
| 2 | **Missing `PENDING_APPROVAL` DB enforcement** | **HIGH** | `User` model has `is_active: bool` only; new Google users would bypass approval | Add additive `approval_status` column + server-side `require_approved_user` dependency on all AI endpoints. |
| 3 | **Local Dev Cookie Domain Drop (`localhost:8000` vs `studio.localhost:3000`)** | **HIGH** | `login/page.tsx` hits `:8000` directly; `kh_session` is host-only locally | Route local OAuth `/start` and `/callback` through `http://studio.localhost:3000/api/v1/auth/oauth/google/*`. |
| 4 | **Admin Account Takeover via Email Collision** | **HIGH** | Not yet guarded in OAuth callback | Explicitly reject any OAuth login whose email matches a `role="admin"` user. |
| 5 | **Unverified Email / Pre-Account Takeover** | **HIGH** | Not yet implemented | Require `email_verified === True` in verified `id_token`; key lookup on `(provider="google", sub)`. |
| 6 | **Missing PKCE (`S256`) & OIDC `nonce`** | **MEDIUM** | Not present in `auth.py:299-306` | Add PKCE `S256` + `nonce` validation against verified `id_token`. |
| 7 | **Token / Code Leakage in Logs or Redirect URLs** | **MEDIUM** | Not yet implemented | Never log `code`, `access_token`, `id_token`, or `client_secret`; issue HttpOnly cookie only. |
| 8 | **Open Redirect on Post-Login `callbackUrl`** | **MEDIUM** | `resolveSafeStudioCallback` exists on frontend, not yet in FastAPI OAuth `/start` | Validate relative Studio `callbackUrl` server-side before storing in `oauth:state`. |

---

## 3. Correct OAuth 2.0 + OIDC + PKCE Flow Diagram

```mermaid
sequenceDiagram
    autonumber
    actor User as Browser (app / studio)
    participant API as FastAPI Auth (/api/v1/auth/oauth/google)
    participant Store as Redis / DB (State & Sessions)
    participant Google as Google OAuth2 / OIDC

    User->>API: GET /start?callbackUrl=/create
    API->>API: Validate callbackUrl (Studio relative path only)
    API->>API: Generate state, nonce, PKCE code_verifier & S256 challenge
    API->>Store: SETEX oauth:state:{state} (600s) {verifier, nonce, callbackUrl}
    API-->>User: 302 Google Auth URL + Set-Cookie kh_oauth_state (HttpOnly, SameSite=Lax)

    User->>Google: Consent & Authenticate
    Google-->>User: 302 /callback?code=...&state=...
    User->>API: GET /callback?code=...&state=... + Cookie kh_oauth_state

    API->>API: Verify state matches HMAC-signed kh_oauth_state cookie
    API->>Store: Atomic GETDEL oauth:state:{state} (prevents replay)
    API->>Google: POST /token (code, client_id, client_secret, code_verifier, redirect_uri)
    Google-->>API: {id_token, access_token}

    API->>API: Verify id_token signature (JWKS), iss, aud, exp, nonce, email_verified=true
    API->>Store: Lookup Account(google, sub); reject if email belongs to role="admin"
    API->>Store: Upsert customer User (new user -> approval_status=PENDING_APPROVAL)
    API->>Store: Create fresh SessionRecord + AuditLog (never log tokens/codes)

    alt User is APPROVED
        API-->>User: 302 Studio {callbackUrl} + Set-Cookie kh_session (HttpOnly, Secure, SameSite=Lax) + Clear kh_oauth_state
    else User is PENDING_APPROVAL
        API-->>User: 302 Studio /pending-approval + Clear kh_oauth_state
    end
```

---

## 4. Exact Google Cloud Console Configuration

### Authorised JavaScript Origins
*(Note: Backend Authorization Code Flow does not strictly require JS origins, but keeping them aligned is good practice)*
- **Development:**
  - `http://localhost:3000`
  - `http://studio.localhost:3000`
- **Production:**
  - `https://app.musickh.com`
  - `https://studio.musickh.com`

### Authorised Redirect URIs
- **Development:**
  - `http://studio.localhost:3000/api/v1/auth/oauth/google/callback` *(recommended for local dev so `kh_session` sets directly on `studio.localhost`)*
  - `http://localhost:8000/api/v1/auth/oauth/google/callback` *(keep if testing FastAPI directly)*
- **Production:**
  - `https://api.musickh.com/api/v1/auth/oauth/google/callback` *(if `api.musickh.com` is deployed as `API_PUBLIC_URL`)*
  - `https://app.musickh.com/api/v1/auth/oauth/google/callback` *(only if `/api/v1/*` is reverse-proxied under `app.musickh.com`)*

---

## 5. Recommended Session & Cookie Architecture

| Cookie | Owner | Attributes (Local Dev) | Attributes (Production HTTPS) |
| :--- | :--- | :--- | :--- |
| `kh_oauth_state` | OAuth Flow | `HttpOnly; SameSite=Lax; Path=/api/v1/auth/oauth; Max-Age=600` (host-only on `studio.localhost`) | `HttpOnly; Secure; SameSite=Lax; Path=/api/v1/auth/oauth; Max-Age=600` (host-only on `api.musickh.com`) |
| `kh_session` | Customer (Public + Studio) | `HttpOnly; SameSite=Lax; Path=/` (host-only on `studio.localhost`) | `HttpOnly; Secure; SameSite=Lax; Path=/; Domain=.musickh.com` |
| `kh_admin_session` / `__Host-kh_admin_session` | Admin Console Only | `HttpOnly; SameSite=Lax; Path=/` (host-only on `admin.localhost`) | `__Host-kh_admin_session; HttpOnly; Secure; SameSite=Strict; Path=/` (strictly host-only on `admin.musickh.com`) |

---

## 6. Implementation Checklist for Codex
1. Add additive migration for `users.approval_status` (`PENDING_APPROVAL` / `APPROVED`) and `require_approved_user` dependency on all protected AI endpoints.
2. Update `GET /api/v1/auth/oauth/google/start` in `apps/api/app/api/v1/auth.py`:
   - Accept optional `callbackUrl`, validate relative Studio path only.
   - Generate `state`, `nonce`, PKCE `code_verifier` + `code_challenge` (`S256`).
   - Store in Redis (`600s` TTL) + set HttpOnly HMAC-signed `kh_oauth_state` cookie.
   - Derive `callback_origin` from `studio.localhost:3000` in local dev proxy mode or `API_PUBLIC_URL` in prod.
3. Implement `GET /api/v1/auth/oauth/google/callback`:
   - Handle `?error=` gracefully with redirect to `/login?oauth_error=...`.
   - Verify `kh_oauth_state` cookie + atomic single-use `GETDEL` from Redis.
   - Exchange `code` + `code_verifier` via `httpx` to `https://oauth2.googleapis.com/token`.
   - Cryptographically verify `id_token` (`google-auth` / JWKS), `iss`, `aud`, `exp`, `nonce`, `email_verified=True`.
   - Reject if email matches any `role="admin"` user.
   - Lookup/create `Account(provider="google", provider_account_id=sub)` and `User(role="user", approval_status="PENDING_APPROVAL")` for new signups.
   - Issue fresh `SessionRecord` + `kh_session` cookie (if `APPROVED`) and redirect cleanly to Studio; clear `kh_oauth_state`.
   - Record sanitized `AuditLog` (zero tokens/codes logged).
4. Update `apps/web/src/app/login/page.tsx` & `register/page.tsx` to initiate `/api/v1/auth/oauth/google/start` via same-origin relative path on `*.localhost`, and render localized `?oauth_error=` banners.

---

## 7. Potential Integration Problems
1. **Localhost cookie mismatch** if `/callback` lands on `localhost:8000` instead of `studio.localhost:3000`.
2. **Next.js rewrite `Host` / `X-Forwarded-Host` header loss** when proxying `/api/v1/auth/oauth/google/start` — ensure `callback_origin` uses explicit config (`API_PUBLIC_URL` or `STUDIO_URL`), never untrusted `Host` headers.
3. **Redis unavailable in local dev** — provide a clean DB-backed fallback table/row for `oauth:state` with TTL if Redis is not running locally.
4. **Cloudflare proxy caching** — ensure `/api/v1/auth/oauth/*` returns `Cache-Control: no-store, private`.

---

## 8. Testing & Verification Plan
- **Unit & Security Pytest Suite (`tests/security/test_google_oauth.py`):**
  1. Valid OAuth flow with mocked Google token + JWKS → creates `Account(google, sub)` + `PENDING_APPROVAL` user → redirects to `/pending-approval`, blocks `/api/v1/jobs/music` with `403`.
  2. Approved Google user → issues fresh `kh_session`, redirects to allowlisted Studio path.
  3. Tampered/missing `state`, mismatched `kh_oauth_state` cookie, or replayed `state` → `400/403`.
  4. Invalid `id_token` signature, wrong `aud`, wrong `nonce`, or `email_verified=False` → `401/403`.
  5. Admin email attempting Google OAuth → `403` (never issues `kh_admin_session` or `kh_session`).
  6. Open redirect attempt (`?callbackUrl=https://evil.com`) → falls back safely to `/`.
  7. User cancellation (`?error=access_denied`) → redirects cleanly to `/login?oauth_error=cancelled`.
- **Unresolved Questions for Product/Infra Sign-Off:**
  1. Will `https://api.musickh.com` be live in Cloudflare DNS before Google OAuth launches, or will production proxy `/api/v1/*` under `https://app.musickh.com`?
  2. For existing email/password customer accounts, should Google OAuth auto-link when `email_verified=True` and `user.is_verified=True`, or require explicit in-app linking?
