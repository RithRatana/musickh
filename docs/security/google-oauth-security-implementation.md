# MusicKH AI — Google OAuth 2.0 / OIDC Security Implementation

**Date:** 2026-12-03  
**Implementation Files:** `apps/api/app/services/google_oauth.py`, `apps/api/app/api/v1/auth.py`, `apps/api/app/api/v1/deps.py`, `apps/api/app/api/v1/jobs.py`

## 1. Security Controls Implemented
- **PKCE (`S256`):** 48-byte `code_verifier` generated per `/start`, `SHA256` base64url `code_challenge` sent to Google, `code_verifier` sent server-to-server on `/token` exchange.
- **Dual-Bound `state` (Login CSRF + Replay Prevention):**
  - 32-byte `state` stored in Redis (`SETEX oauth:state:{state} 600`) with atomic `GETDEL` single-use consumption (in-memory TTL fallback if Redis unavailable locally).
  - Bound to `HttpOnly; SameSite=Lax; Path=/api/v1/auth/oauth; Max-Age=600` HMAC-SHA256 signed `kh_oauth_state` cookie.
- **OIDC `id_token` Cryptographic Verification:** RS256 PKCS#1 v1.5 signature verified against Google JWKS (`https://www.googleapis.com/oauth2/v3/certs`), plus strict validation of `iss`, `aud == GOOGLE_CLIENT_ID`, `exp`, single-use `nonce`, and `email_verified === True`.
- **Account Linking & Admin Isolation:**
  - Primary lookup by immutable `(provider="google", provider_account_id=sub)` in `accounts`.
  - Any Google email matching `role="admin"` is rejected immediately (`oauth_error=admin_not_allowed`).
  - Unverified existing password accounts are NOT silently linked (`oauth_error=account_exists_unverified`), preventing pre-account takeover.
- **Account Approval (`PENDING_APPROVAL`):**
  - Additive `users.approval_status` column (`V2__user_approval_status.sql`); existing users default to `APPROVED`; new Google signups are created as `PENDING_APPROVAL` and redirected to `/pending-approval`.
  - `require_approved_user` blocks `PENDING_APPROVAL` users server-side (`403`) on protected AI generation.
- **Session Rotation & Cache Control:** Always creates a fresh `SessionRecord` on OAuth callback; sets `Cache-Control: no-store, private`; never logs authorization codes, tokens, or secrets.
- **Open Redirect Prevention:** `sanitize_studio_callback_path()` accepts only allowlisted relative Studio paths.
