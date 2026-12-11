# Phase B — Neon Admin Database Isolation Audit

**Audit date:** 2026-12-11  
**Scope:** Read-only Neon metadata and schema inspection. No SQL writes, migrations, branch changes, or credential reads were performed.

## Neon projects and branches observed

### Admin

- Neon project: `musickh-ai-admin`
- Database: `neondb`
- Inspected branch: `production`
- Public schema: 19 tables, including Admin accounts, sessions, RBAC, MFA, recovery, audit, Flyway history and Studio control-plane tables.
- Neon Auth schema: 9 tables.
- `flyway_schema_history_admin`: successful versions V1 through V8.

### Customer

- Neon project: `musickh`
- Database: `neondb`
- `develop` branch: 39 public tables.
- `production` branch: 0 public tables.
- `staging` branch: 0 public tables.

These are observations of the connected Neon account, not proof of which branch is currently used by each live application. Before any rollout, compare the deployed runtime's non-secret project/endpoint identifiers with these projects and branches. Never request or print passwords or full connection strings.

## Confirmed code/database mismatches

1. `services/java/admin-service/src/main/resources/application.yml` previously fell back from `JAVA_DATABASE_*` to generic `DATABASE_*`. This could direct Admin Service to a Customer connection if Admin-specific variables were absent.
2. The repository contains Admin Flyway migration files V1–V3, but the inspected Admin production database records V1–V8. Exact V4–V8 source files are not present in the inspected repository tree.
3. Java Admin JPA entities map to `audit_logs` and `service_ownership_registry`; neither table exists in the inspected Admin production schema. The existing Admin audit table is `admin_audit_events`.

## Safe remediation order

1. Require Admin-only JDBC URL, username and password with no Customer fallback.
2. Keep Admin credentials in an Admin-only environment file/secret scope, not the shared Python API/worker environment.
3. Recover and checksum-verify exact V4–V8 SQL from the authoritative source; do not recreate them from table metadata.
4. Review and resolve the JPA-to-Admin-schema mapping while preserving audit immutability and existing records.
5. Create/use a disposable Neon development branch from the Admin project and validate Flyway + Hibernate schema validation there.
6. Only after successful staging verification, separately request authorization for any production environment or routing change.

## Explicitly not performed

- No production or staging environment variables changed.
- No Neon database, branch, role, grant, table, or row changed.
- No Flyway migration executed.
- No Admin identity, session, MFA, RBAC, or audit data copied or deleted.
