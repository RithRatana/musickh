# MusicKH AI — `admin-service`

Internal Admin Service: Admin accounts, RBAC roles, permissions, immutable audit logs, and security posture (strictly role='admin').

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

## Dedicated database configuration

The Admin Service must connect only to the dedicated Neon project
`musickh-ai-admin` (database `neondb`). Configure these variables only in the
Admin Service runtime:

- `JAVA_DATABASE_JDBC_URL`
- `JAVA_DATABASE_USERNAME`
- `JAVA_DATABASE_PASSWORD`

There is intentionally no fallback to `DATABASE_URL` or
`PYTHON_DATABASE_URL`. Missing Admin database credentials must stop startup
rather than risk connecting to the Customer database.

Use `infrastructure/deployment/.env.admin-service.example` as a template.
Do not attach that file to the Python API or worker containers. Keep populated
secrets in the deployment secret manager and never commit them.

## Phase B rollout blockers

Do not enable Java Admin routing against the persistent Admin database until
all of the following are resolved:

1. Recover and review the exact Flyway V4–V8 SQL sources. The connected Admin
   production branch records V1–V8, while the repository snapshot contains
   only V1–V3. Do not reconstruct or baseline over missing migrations.
2. Resolve the JPA schema mismatch: `AuditLogEntity` maps to
   `audit_logs` and `DomainAuditRecord` maps to
   `service_ownership_registry`, but neither table exists in the inspected
   Admin production schema. The existing audit table is
   `admin_audit_events`; any mapping change must preserve its immutable
   audit semantics and existing records.
3. Verify the Admin Service runtime uses the dedicated Neon project and a
   least-privilege Admin database role.
4. Validate Flyway and Hibernate schema validation against a Neon development
   branch cloned from the dedicated Admin project.

No persistent Neon database has been modified by this Phase B change.

**Dependency:** the dedicated Gateway token in
`infrastructure/deployment/.env.admin-service.example` is consumed by Phase A
PR #5. Do not roll out the Admin Service environment until Phase A's gateway
trust-boundary changes and this Phase B database isolation change have both
been reviewed and integrated.
