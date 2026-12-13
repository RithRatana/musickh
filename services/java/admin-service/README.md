# MusicKH AI — `admin-service`

Internal Admin Service: independent Admin accounts, RBAC roles, permissions, MFA, sessions, access governance, and immutable audit events. It does not connect to Customer infrastructure.

## Port
`8083`

## Build & Test
```bash
mvn -f ../pom.xml -pl admin-service test
```

## Health & OpenAPI
- `GET /api/v1/admin/status`
- `GET /actuator/health`
- `GET /v3/api-docs` (authenticated `SUPER_ADMIN` only)

## Admin login protections

Password login is limited to 20 requests per client address per minute. When the dedicated Admin Redis is configured, the limit is shared across service instances; if Redis is absent or unavailable, the service logs the degraded state and applies a bounded process-local limit. Configure `ADMIN_REDIS_URL` for production multi-instance deployments. Account lockout remains in place independently.

Forgot-password requests use a separate IP limit and a per-account email limit. Reset tokens are stored as SHA-256 hashes, expire after 15 minutes, are single-use, and revoke active Admin sessions on successful reset without changing the account's role, status, or mandatory MFA setting. Resend delivery requires `RESEND_API_KEY`, `EMAIL_FROM`, and `ADMIN_URL`; missing email configuration is reported by the generic recovery response and no reset token is created.

## Dedicated Admin infrastructure

Configure only the dedicated Admin resources for Neon project `musickh-ai-admin` (`silent-math-73096881`), branch `production`: `ADMIN_NEON_PROJECT=musickh-ai-admin`, `ADMIN_DATABASE_NAME=neondb`, `ADMIN_DATABASE_JDBC_URL`, `ADMIN_DATABASE_USERNAME`, `ADMIN_DATABASE_PASSWORD`, and `ADMIN_REDIS_URL`.

There is intentionally no `DATABASE_URL` fallback. When launched from the repository, the Admin environment loader reads only Admin-scoped variables from `.env.development` or `.env.production`; set `APP_ENV=production` or `MUSICKH_ENV_FILE=.env.production` for production selection. External process variables take precedence. Flyway is disabled by default; enable `ADMIN_FLYWAY_ENABLED=true` only after an approved backup and migration review.

The Admin database owns only Admin/control-plane tables. The generic `service_ownership_registry` placeholder is not part of this service's schema or migrations and must not be added as a shared cross-service table.

Local and Production Admin use the same production database. Local Admin writes therefore affect Production Admin data. The Customer project `musickh` and its connection credentials are never loaded into the Admin service.

The opt-in Java authentication adapter uses a same-origin Next.js proxy for login, MFA, recovery, and session verification so the host-only Java cookie remains on the Admin site. The broader Admin console API migration is incomplete: most dashboard and management pages still call the Python Admin API and are not backed by Java sessions. Keep the Java adapter disabled for a full-console cutover until API parity and an approved session integration are complete.

## First-login MFA enrollment

When an active Admin has mandatory MFA enabled but no verified factor, password login issues a 10-minute enrollment-only session. That session can call `POST /api/v1/admin/auth/mfa/enroll` and `POST /api/v1/admin/auth/mfa/verify`; it cannot access normal Admin routes. Valid TOTP verification promotes the session to an 8-hour Admin session and returns recovery codes. Flyway V8 adds the session-purpose column; apply it through the reviewed Admin migration procedure before deploying this code. MFA remains mandatory.

## One-time SUPER_ADMIN password reset

The opt-in reset runner is limited to `musickh.team@gmail.com`, requires a real terminal for hidden password entry, and refuses to run unless `.env.production`, the Admin Neon project/branch/database/role, TLS JDBC settings, and the live SQL database identity match the approved Admin production target. It does not run Flyway. It updates the BCrypt password hash, clears login lockout counters, revokes active Admin sessions, writes an audit event, and preserves account status, assigned roles, and mandatory MFA.

Run from this module's directory only after explicit production-write authorization:

```sh
APP_ENV=production MUSICKH_ENV_FILE=.env.production mvn \
  -Dspring-boot.run.arguments="--spring.main.web-application-type=servlet,--server.address=127.0.0.1,--server.port=0,--spring.flyway.enabled=false,--spring.jpa.hibernate.ddl-auto=validate,--musickh.admin.password-reset.enabled=true" \
  spring-boot:run
```

Never pass a password as a command-line argument or enter it in chat.
