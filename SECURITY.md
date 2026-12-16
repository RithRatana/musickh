# Security Policy & Controls — KH MUSIC AI VOICE

## Implemented Controls
1. **Password Hashing**: Argon2id (`argon2-cffi`) with PBKDF2-SHA256 fallback (310,000 iterations). Plaintext passwords are never stored.
2. **Sessions & Cookies**: HMAC-SHA256 signed JWT stored in `HttpOnly`, `SameSite=Lax` cookies (`Secure=true` in production), backed by revocable `sessions` table records.
3. **CSRF Protection**: Double-submit HMAC CSRF token (`X-CSRF-Token`) required on all state-changing cookie-authenticated requests.
4. **RBAC & Ownership**: Server-side `get_current_user` and `require_admin` dependencies enforce role and `user_id` ownership on every protected route.
5. **Upload Validation**: File size limits (`MAX_UPLOAD_SIZE_MB`), extension allowlists, MIME checks, magic-byte inspection, filename sanitization, and `resolve_safe_path` path-traversal prevention.
6. **Private Object Storage**: Cloudflare R2 buckets remain private; downloads use short-lived presigned URLs.
7. **Rate Limiting & Idempotency**: Sliding-window rate limiting on auth and API routes; `idempotency_key` deduplication prevents duplicate job charges.
8. **GPU Spending Guardrails**: `GPU_DAILY_SPEND_LIMIT_USD` and `GPU_MAX_CONCURRENT_JOBS` enforced server-side. Provider API keys are never sent to the browser.
9. **Audit Logging**: Auth events, user/credit modifications, and system setting updates are recorded in `audit_logs`.

## Reporting Vulnerabilities
Do not open public issues for security vulnerabilities. Rotate any suspected compromised secrets (`SECRET_KEY`, `CSRF_SECRET_KEY`, `RUNPOD_API_KEY`, `R2_SECRET_ACCESS_KEY`) immediately and contact the platform administrator.
