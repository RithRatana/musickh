# MusicKH AI — Authentication Ownership & Strangler-Fig Reconciliation

**Date:** 2026-12-03

## 1. Authoritative Auth Owner Decision (Zero Duplicate Session Systems)

| Component | Current Role | Target Phase 3 Role |
| :--- | :--- | :--- |
| **`apps/api/app/api/v1/auth.py` + `services/google_oauth.py`** | **Active Authoritative Auth Owner** — owns `users`, `sessions`, `accounts`, `kh_session`, Google OAuth 2.0 + OIDC + PKCE, and `approval_status` enforcement for live Studio. | Retired cleanly after `services/java/auth-service` achieves 100% endpoint parity. |
| **`services/java/auth-service`** | Holds Flyway schema ownership (`V1__baseline_schema_ownership.sql`, `V2__user_approval_status.sql`) and `/api/v1/auth/introspect`. | Becomes the single authoritative business auth owner behind `api.musickh.com`. |
| **`apps/api/app/api/v1/admin_auth.py`** | Strictly isolated Admin authentication (`kh_admin_session` / `__Host-kh_admin_session` + TOTP MFA). Never accepts Google OAuth. | Migrated to `services/java/admin-service` / `auth-service` with identical isolation. |

## 2. Migration Safety Guarantee
- Both `apps/api` and `services/java/auth-service` share the exact same PostgreSQL tables (`users` including additive `approval_status`, `accounts` keyed on `(provider, provider_account_id)`, and `sessions`).
- Moving `/api/v1/auth/oauth/google/*` from FastAPI to Java behind `https://api.musickh.com/api/v1/auth/oauth/google/callback` requires **zero Google Cloud Console redirect URI changes** and **zero frontend URL changes**.
