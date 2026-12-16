# MusicKH AI — Social Login Security & Configuration Specification

> **Policy:** Social Login (**Google**, **Facebook**, **Apple**) is enabled for **User Studio (`studio.musickh.com`) ONLY**.  
> - **Public Website (`app.musickh.com`):** Publicly accessible; no login required.  
> - **Admin Console (`admin.musickh.com`):** Isolated Email/Password + TOTP MFA; **NEVER** accepts Social Login.

---

## 1. Unified Provider Matrix

| Provider | Studio Status Endpoint | Start Endpoint | Callback Endpoint (Prod) | Required Env Vars | Implementation Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Google** | `GET /api/v1/auth/oauth/google/status` | `GET /api/v1/auth/oauth/google/start` | `https://api.musickh.com/api/v1/auth/oauth/google/callback` | `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET` | **Implemented & Verified** (OIDC + PKCE `S256` + `state` + `nonce` + RS256 JWKS) |
| **Facebook** | `GET /api/v1/auth/oauth/facebook/status` | `GET /api/v1/auth/oauth/facebook/start` | `https://api.musickh.com/api/v1/auth/oauth/facebook/callback` | `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` | Status & config wired; reports `Not Configured` when credentials are absent |
| **Apple** | `GET /api/v1/auth/oauth/apple/status` | `GET /api/v1/auth/oauth/apple/start` | `https://api.musickh.com/api/v1/auth/oauth/apple/callback` | `APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` | Status & 4-credential check wired; reports `Not Configured` when any credential is absent |

---

## 2. Security Controls Enforced

1. **PKCE (`S256`) + Single-Use `state` + `nonce`:**
   - OAuth state is stored in Redis (with TTL) and deleted immediately upon callback consumption to prevent replay and CSRF attacks.
2. **Cryptographic ID Token Verification:**
   - Google ID tokens are verified against Google's RS256 JWKS (`iss`, `aud`, `exp`, `nonce`, `email_verified=true`).
3. **Strict Admin Isolation:**
   - If a social login email matches an existing `role="admin"` account, authentication is **rejected** (`403`) — social login can never mint an admin session or bypass TOTP MFA.
   - Admin and Studio use distinct session cookie names (`musickh_admin_session` vs `musickh_user_session`).
4. **Mandatory `PENDING_APPROVAL` Gate:**
   - Newly created Studio accounts default to `approval_status="PENDING_APPROVAL"`.
   - `require_approved_user` is enforced across **all protected AI/DSP endpoints**:
     - `POST /api/v1/jobs/music`, `/jobs/rvc`, `/jobs/separation`, `/jobs/batch`, `/jobs/{job_type}/{job_id}/retry`
     - `POST /api/v1/audio-dsp/enhance`, `/audio-dsp/effects`, `/audio-dsp/edit`
     - `POST /api/v1/song-conversion/analyze-upload`, `/song-conversion/jobs`, `/song-conversion/jobs/{job_id}/retry`
     - `POST /api/v1/library/convert-audio`
   - Unapproved users receive `403 Forbidden` until explicitly promoted to `APPROVED` by an Admin.
