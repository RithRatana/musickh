# MusicKH AI — Stage 3 Security Audit Findings

**Audit Scope:** Java Spring Security configs, Python internal auth, session/JWT interoperability, database & financial transaction integrity, secret handling, and RBAC separation.

---

## SEC-01 — Python AI Internal Endpoints Are Fail-Open When `INTERNAL_SERVICE_TOKEN` Is Unset
- **Severity:** Critical
- **Affected Files:** `services/python/{ai-orchestrator,music-generation,vocal-separation,voice-conversion,audio-enhancement,audio-processing}/app/api/routes.py`
- **Actual Evidence:**
  ```python
  def verify_internal_token(x_internal_token: str | None = Header(default=None)) -> None:
      expected = get_settings().internal_api_token
      if expected:
          if not x_internal_token or not hmac.compare_digest(x_internal_token, expected):
              raise HTTPException(status_code=401, detail="Invalid internal service token")
  ```
  When `INTERNAL_SERVICE_TOKEN` is empty (the default), `if expected:` evaluates to `False` and **allows unauthenticated access** to `POST /internal/v1/jobs`, `GET /internal/v1/jobs/{job_id}`, and `POST /internal/v1/jobs/{job_id}/cancel`.
- **Current Status:** `PARTIAL` (Unsafe default)
- **Required Fix:** Fail-closed in all non-test environments (`if not expected: raise HTTPException(status_code=503, detail="Internal auth token not configured")`), allowing bypass ONLY when an explicit test flag is set in pytest.
- **Dependencies:** Shared internal token secret provisioned via `.env.local` / secret manager.
- **Recommended Implementation Order:** Phase 3A (Immediate fix before exposing any Python service).

## SEC-02 — Java Services Lack Session Cookie / JWT Authentication Filter & Internal Token Verification
- **Severity:** Critical
- **Affected Files:** `services/java/*/src/main/java/com/musickh/*/security/SecurityConfig.java`
- **Actual Evidence:** All 11 Java services configure `.anyRequest().authenticated()` with `SessionCreationPolicy.STATELESS`, but register **no `JwtDecoder`, no session introspection filter, and no `X-Internal-Token` filter**. Consequently, they cannot authenticate existing MusicKH AI users/admins or verify caller identity on internal calls.
- **Current Status:** `NOT IMPLEMENTED`
- **Required Fix:** Implement:
  1. `api-gateway` + `auth-service` session/JWT verification compatible with existing `kh_session` (customer) and `kh_admin_session` (admin) cookies, preserving strict Admin vs. User cookie isolation.
  2. Internal service-to-service signed JWT or `X-Internal-Token` filter carrying verified `X-Actor-Id`, `X-Actor-Role` (`user` vs `admin` vs `super_admin`), and `X-Correlation-Id` (never trusting client-supplied identity headers!).
- **Dependencies:** `auth-service` session introspection or shared asymmetric JWT signing keys.
- **Recommended Implementation Order:** Phase 3A.

## SEC-03 — Default Database Password Fallback in Java `application.yml`
- **Severity:** Medium
- **Affected Files:** `services/java/*/src/main/resources/application.yml` (all 10 DB-owning services)
- **Actual Evidence:** `application.yml` contains `username: ${DATABASE_USERNAME:postgres}` and `password: ${DATABASE_PASSWORD:postgres}`. While only a local fallback, production containers must never silently fall back to default credentials.
- **Current Status:** `PARTIAL`
- **Required Fix:** Remove hardcoded credential fallbacks from base `application.yml`; require `DATABASE_URL`, `DATABASE_USERNAME`, and `DATABASE_PASSWORD` via environment variables and move local defaults strictly to `application-local.yml`.
- **Dependencies:** None.
- **Recommended Implementation Order:** Phase 3A.

## SEC-04 — Financial & Credit Atomicity Not Yet Implemented in Java Services
- **Severity:** High
- **Affected Services / Files:** `services/java/credit-service/`, `services/java/payment-service/`
- **Actual Evidence:**
  - `credit-service` only has a pure math method `computeDeductedBalance(long, long)`. It does **not** yet perform `SELECT ... FOR UPDATE` pessimistic locking on `credits` rows, does **not** write atomic `credit_transactions` ledger rows in the same `@Transactional` boundary, and does **not** enforce DB-level idempotency keys on credit deductions/refunds.
  - `payment-service` has `verifyHmacSignature()`, but has **no** webhook controller, **no** replay-window timestamp validation, and **no** idempotent transaction upsert against `payments`.
- **Current Status:** `PARTIAL` (Math/HMAC helpers exist; DB transactions & idempotency `NOT IMPLEMENTED`)
- **Required Fix:** Implement `@Transactional(isolation = Isolation.SERIALIZABLE)` or pessimistic row locks (`@Lock(LockModeType.PESSIMISTIC_WRITE)`) in `credit-service` with unique `idempotency_key` constraint on `credit_transactions`; add timestamp-checked HMAC webhook controller in `payment-service`.
- **Dependencies:** Real JPA entity mappings for `credits`, `credit_transactions`, and `payments`.
- **Recommended Implementation Order:** Phase 3B (Before migrating any paid or credit-deducting endpoint).

## SEC-05 — CSRF Protection Disabled Globally Across Java Services
- **Severity:** Medium
- **Affected Files:** `services/java/*/src/main/java/com/musickh/*/security/SecurityConfig.java`
- **Actual Evidence:** `.csrf(csrf -> csrf.disable())` is set in all 11 services, including `api-gateway` and `auth-service`.
- **Current Status:** `PARTIAL`
- **Required Fix:** Keep CSRF disabled only on internal token-authenticated downstream services (`X-Internal-Token` / Bearer JWT), and enforce **mandatory double-submit / session-bound CSRF validation (`X-CSRF-Token`)** at `api-gateway` and `auth-service` for all cookie-authenticated mutating requests (`POST`, `PUT`, `PATCH`, `DELETE`), matching `apps/api/app/api/v1/deps.py:verify_csrf`.
- **Dependencies:** SEC-02.
- **Recommended Implementation Order:** Phase 3A.

## SEC-06 — Verified Existing Security Controls (Preserved in `apps/api` — Do Not Regress)
- **Status:** `PASS` (in `apps/api`, must be preserved 1:1 during Java migration)
- **Evidence:**
  - Separate Admin vs. User cookie scopes & `uq_users_email_role (email, role)` verified by `tests/security/test_admin_auth_isolation.py` and `tests/api/test_admin_118_separation.py`.
  - Environment-scoped Super Admin policy (`dev@rithratana.com` local only; `admin@rithratana.com` prod `SUPER_ADMIN`; `support@rithratana.com` prod `ADMIN`) verified in both `apps/api/app/core/admin_rbac.py` and `services/java/auth-service/.../AuthServiceTests.java`.
  - Studio visibility policy (`AI MusicKH` only by default) + hard `$10.00` external AI spend cap verified in `apps/api/app/services/music_engine_router.py` and `services/java/ai-orchestrator-service/.../AiOrchestratorServiceTests.java`.
