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
- `GET /v3/api-docs`

## Dedicated Admin infrastructure

Configure only the dedicated Admin resources for Neon project `music-ai-admin`: `ADMIN_NEON_PROJECT=music-ai-admin`, `ADMIN_DATABASE_JDBC_URL`, `ADMIN_DATABASE_USERNAME`, `ADMIN_DATABASE_PASSWORD`, and `ADMIN_REDIS_URL`.

There is intentionally no `DATABASE_URL` fallback. Production provisioning, migrations, and secret rotation remain owner-approved operations.

Manual owner setup (not performed by this repository): create/select the existing Neon project named exactly `music-ai-admin`, create a dedicated database role, enable the Admin Redis instance, and supply the resulting Admin-only credentials to the Java runtime. The Customer project remains `music-ai`; do not place its connection string in this service.

Frontend migration is opt-in until cutover approval: set `NEXT_PUBLIC_ADMIN_JAVA_API_ENABLED=true` and `NEXT_PUBLIC_ADMIN_JAVA_API_URL` to the Java Admin API base (ending at `/api/v1`) in an isolated test environment. The default remains the existing Python route set for rollback safety.
