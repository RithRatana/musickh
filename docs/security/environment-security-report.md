# MusicKH AI — Environment Security Report

> **Assessment Scope:** Repository-wide secret hygiene, runtime config validation, frontend/backend isolation, and approval enforcement.

---

## 1. Automated Security Verification Results

| Check | Command / Scope | Result | Evidence |
| :--- | :--- | :---: | :--- |
| **Template Secret Scan** | Regex scan across `.env*.example`, `apps/*/.env.example` | **PASS** | `CLEAN: No real secrets in templates` |
| **Frontend `NEXT_PUBLIC_` Leak Scan** | Regex scan across `apps/web/src/` for `SECRET`, `PASSWORD`, `PRIVATE`, `TOKEN`, `KEY` | **PASS** | `CLEAN: No secret-named NEXT_PUBLIC_ vars` |
| **Gitignore Protection** | `.gitignore` review | **PASS** | Excludes `.env`, `.env.local`, `.env.production`, `.env.staging`, `.env.test`, `.env.*.local`, `*.pem`, `*.key`, `*.p8` |
| **Production Startup Validation** | `tests/api/test_environment_config.py` | **PASS** | Rejects `DEBUG=true`, `COOKIE_SECURE=false`, `AI_MOCK_MODE=true`, localhost DB/Redis/GPU, weak secrets, non-TLS `redis://`, and JDBC URLs in Python without leaking secret values |
| **Admin vs. Studio Auth Isolation** | `tests/security/test_admin_auth_isolation.py` & `tests/security/test_google_oauth.py` | **PASS** | Admin accounts blocked from Studio OAuth; separate cookies & guards verified |
| **Approval Gate Enforcement** | `tests/api/test_environment_config.py` (`test_pending_approval_blocked_across_protected_ai_endpoints`) | **PASS** | `PENDING_APPROVAL` receives `403` across all protected AI/DSP/conversion routes |

---

## 2. Hardening Fixes Applied

1. **Runtime PostgreSQL Driver Isolation:** `apps/api/app/db/session.py` now binds `settings.effective_database_url` (preferring `PYTHON_DATABASE_URL` and rejecting `jdbc:` URLs), while all 10 Java services prefer `JAVA_DATABASE_JDBC_URL` / `JAVA_DATABASE_USERNAME` / `JAVA_DATABASE_PASSWORD`.
2. **Upstash Redis TLS Support:** `services/java/api-gateway/src/main/resources/application.yml` supports `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`, and `REDIS_SSL_ENABLED=true`.
3. **Zero Mock Fallback in Production:** `Settings.check_ai_provider_available()` and `Settings.validate_production_config()` hard-block `AI_MOCK_MODE=true`, `GPU_PROVIDER=mock`, and localhost GPU endpoints in production.
4. **Apple OAuth 4-Credential Gate:** `/api/v1/auth/oauth/apple/status` now requires all four credentials (`APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`) before reporting `configured: true`.

---

## 3. Residual Risks & Owner Actions Required

- **External Credentials Not Yet Provisioned:** Live Cloudflare R2, Neon Production, Upstash Production, Google/Meta/Apple OAuth apps, and RunPod GPU endpoints must be created by the owner per [`docs/deployment/owner-credentials-checklist.md`](../deployment/owner-credentials-checklist.md).
- **Live Production Verification Pending:** End-to-end live OAuth callback, live R2 signed URL download, and live RunPod GPU inference cannot be verified until external credentials are configured in production hosting.
