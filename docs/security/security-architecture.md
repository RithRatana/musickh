# MusicKH AI — Security Architecture

1. **Separated Authorization Domains**: Internal Admin accounts (`role="admin"`) and customer accounts (`role="user"`) use separate authentication flows, separate cookies, and separate APIs.
2. **Environment-Specific Super Admin Policy**:
   - **Local Development**: `dev@rithratana.com` = `SUPER_ADMIN` (local only; never in production).
   - **Production**: `admin@rithratana.com` = `SUPER_ADMIN`; `support@rithratana.com` = `ADMIN` (never `SUPER_ADMIN`).
   - Enforced server-side via verified DB roles + environment checks (never by email alone).
3. **Service-to-Service Auth (SEC-01 & Internal Filter)**:
   - All 6 Python AI services enforce **fail-closed** `X-Internal-Token` authentication using constant-time HMAC comparison (`503` when `INTERNAL_SERVICE_TOKEN` is unset; `401` when missing/invalid).
   - The Admin Service uses a dedicated `ADMIN_GATEWAY_INTERNAL_TOKEN`, separate from the generic `INTERNAL_SERVICE_TOKEN`, and fails closed when it is missing or invalid. It requires gateway-verified `X-Actor-Id`, base `X-Actor-Role=admin`, and `X-Actor-Rbac-Role`; client-supplied actor headers are stripped before forwarding.
   - Other downstream Java services retain their existing `INTERNAL_SERVICE_TOKEN` contract. Admin route migration is opt-in through `ADMIN_SERVICE_BASE_URL` and explicit route overrides; unset configuration preserves the legacy FastAPI upstream.
4. **Gateway Session Auth, CSRF & Rate Limiting (SEC-02 & SEC-05)**:
   - `api-gateway` preserves existing `kh_session` (customer) and `kh_admin_session` / `__Host-kh_admin_session` (admin) cookies with strict domain isolation (`403` on cross-domain cookie use) and verifies live sessions against upstream `/auth/me` and `/admin/auth/me` (no new incompatible JWT format invented).
   - Cookie-authenticated state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) require a valid session-bound `X-CSRF-Token` (`403` on missing/mismatched token).
   - Redis-backed rate limiting (`auth`, `session_check`, `admin_read`, `general`) returns `429 Too Many Requests` with `Retry-After`.
5. **Credential Hygiene (SEC-03)**:
   - Base Java `application.yml` files contain zero hardcoded database passwords or usernames and require `${DATABASE_URL}`, `${DATABASE_USERNAME}`, and `${DATABASE_PASSWORD}` from environment variables with `spring.jpa.show-sql: false`.
6. **Webhooks & Secrets**: `payment-service` validates HMAC-SHA256 signatures; provider secrets are encrypted at rest and never returned in plaintext.
7. **Studio Visibility Policy**: Only `AI MusicKH` is exposed in Music Studio by default; external paid engines remain hidden behind Admin controls with a hard `$10.00` testing cap.
