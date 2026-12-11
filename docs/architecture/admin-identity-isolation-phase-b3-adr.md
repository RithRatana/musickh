# Admin Identity Isolation — Phase B.3 Architecture Decision Record

**Status:** Proposed; documentation-only  
**Date:** 2026-12-12  
**Scope:** Admin identity, sessions, MFA, RBAC, audit, and Customer/Admin database boundary  
**Production impact:** None. This document does not authorize or perform runtime, schema, routing, or deployment changes.

## Decision

The existing Admin authentication authority must be migrated as a single, explicitly staged capability from the legacy FastAPI implementation to the dedicated Admin data domain. The Java 21 / Spring Boot 3 Admin Service remains the target Admin backend. Customer authentication and Customer data remain on the existing Python / FastAPI service and Customer database.

Do not switch Admin login, session verification, MFA, RBAC, or audit writes to the Admin database until the target Java implementation, schema compatibility, account mapping, session lifecycle, and rollback path have passed staging verification.

## Verified repository facts on the inspected main revision

- `apps/api/app/db/session.py` creates one SQLAlchemy engine from `settings.effective_database_url` and exports one `SessionLocal` / `get_db()` dependency.
- `apps/api/app/api/v1/deps.py` injects `get_db()` into authentication, session lookup, CSRF validation, and RBAC dependencies. It resolves both Customer and Admin principals through the shared `User` and `SessionRecord` models; request path and cookie selection distinguish the scopes, but the database session dependency is shared.
- `apps/api/app/api/v1/admin_auth.py` authenticates Admins using `User.role == "admin"`, persists `SessionRecord`, and reads MFA configuration from `SystemSetting`.
- `apps/api/app/core/admin_rbac.py` reads role assignments and custom permission definitions from `SystemSetting`.
- `services/java/admin-service` is not yet a complete Admin identity provider. Existing controllers cover a limited status / governance surface; they do not replace the legacy Admin login, session, MFA, or full RBAC lifecycle.
- The connected Admin Neon production schema was previously inspected read-only and contains dedicated `admin_accounts`, `admin_sessions`, role / permission tables, MFA tables, and `admin_audit_events`.
- The connected Admin production database records Flyway V1–V8, while the repository snapshot inspected during Phase B exposed only V1–V3 migration source files. Exact V4–V8 SQL and checksums are a release blocker until recovered from an authoritative source.
- The Admin audit table includes a required `event_hash` column. Its exact generation / verification contract must be recovered before any Java audit writer is enabled.
- The Phase A and Phase B pull requests are open Draft PRs and have diverged from the current `main` revision. They must be rebased / reconciled and re-reviewed against current `main`; earlier CI success on their previous commits is not current-main release evidence.

## Required target boundaries

### Customer domain

- Customer identity and sessions stay in the Customer database.
- Customer principal role remains `user`.
- Customer FastAPI continues to own Customer authentication and Customer APIs.
- No Admin-only credentials, tables, or session tokens are introduced into Customer runtime configuration.

### Admin domain

- Admin identity, sessions, role assignments, permissions, MFA factors, recovery material, and audit events are owned by the dedicated Admin database.
- Admin principal role remains `admin`; granular privileges are derived from explicit Admin role / permission assignments.
- Admin database credentials are injected only into the Admin Service runtime and are never available to Customer API or worker containers.
- Admin Service must fail closed when its dedicated database or gateway trust credentials are absent.
- Cross-domain communication uses authenticated service APIs / events, not cross-database SQL or shared ORM sessions.

## Migration sequence and gates

1. **Runtime inventory (read-only):** verify deployed service image digests, non-secret database project / branch / endpoint identifiers, environment variable names, Caddy / Compose routing, and the currently active Admin auth issuer. Never print credentials or connection strings.
2. **Schema provenance:** recover exact Admin Flyway V4–V8 SQL from authoritative deployment source; compare checksums and migration history. Do not reconstruct, baseline, repair, or rerun migrations by assumption.
3. **Identity mapping:** inventory existing Admin accounts and legacy IDs, unique constraints, disabled / deleted states, role assignments, and ownership relationships. Produce a deterministic, reversible mapping to `admin_accounts`. Do not copy passwords or reset MFA without a separately reviewed secure migration design.
4. **Session strategy:** document existing cookie names, token format, token hashing, CSRF binding, expiry, revocation, and concurrent-session behavior. Define a bounded compatibility bridge or forced re-authentication policy with explicit user impact. Never accept Customer cookies on Admin routes or vice versa.
5. **MFA and recovery:** map TOTP secret storage, recovery-code hashing / one-time consumption, rotation, lockout, and audit semantics. Protect secrets in transit and at rest; do not log them.
6. **RBAC parity:** map every current role slug and permission tuple to Admin role / permission tables. Verify environment ceilings and prevent privilege escalation. No implicit Super Admin grants.
7. **Audit parity:** recover the existing event hash algorithm, canonicalization, ordering, append-only constraints, and verification procedure. Preserve historical rows and API response compatibility.
8. **Implementation:** implement Admin identity / session / MFA / RBAC / audit modules in Java 21 / Spring Boot 3, with isolated datasource configuration and method-level authorization. Keep legacy FastAPI routes available during the staged cutover.
9. **Disposable integration testing:** validate exact migration checksums, Hibernate schema validation, account mapping, login, logout, session expiry / revocation, CSRF, MFA, recovery, RBAC denial cases, audit append / verification, and Customer/Admin isolation against a disposable database with schema provenance established.
10. **Staging canary:** deploy behind disabled-by-default routing; verify health, logs, traces, database identity, security events, and rollback. Run Admin test accounts first; do not bulk-migrate or invalidate sessions without a reviewed execution plan.
11. **Production rollout:** require explicit release approval after staging sign-off. Use a reversible routing switch, backup / restore checkpoint, monitored canary, and documented rollback to the legacy Admin auth authority. No destructive schema changes during the cutover window.

## Release blockers

- Exact V4–V8 migration sources and checksums are not yet verified in the repository.
- Runtime production database endpoint / branch ownership is not yet verified from deployment configuration.
- Complete Java Admin authentication, session, MFA, and RBAC replacement is not yet implemented.
- Existing Admin identity and session mapping has not been reconciled.
- Audit `event_hash` generation / verification contract is not yet verified.
- Phase A / B PRs are stale relative to current `main` and require reconciliation plus fresh CI.
- The current Contabo route sends the public API hostname directly to FastAPI; production Gateway insertion and network policy require a separate infrastructure review.

## Explicit non-goals

- No Customer authentication migration.
- No change to Customer or Admin role meanings.
- No database rename, reset, baseline, schema repair, or data deletion.
- No payment activation or payment implementation.
- No production environment, DNS, Caddy, Compose, firewall, or routing change in this phase.
- No merge or deployment is implied by this ADR.

## Acceptance criteria

This phase is complete only when the Admin identity authority is independently hosted, all Admin auth and authorization flows use the Admin database, Customer flows remain isolated, all compatibility and security tests pass, schema provenance and audit integrity are verified, staging canary and rollback are proven, and production release approval is recorded.


## Phase B.4 — read-only verification evidence (2026-12-12)

The following was checked against the connected Neon Admin project's production branch using catalog reads and a read-only Flyway history query. No SQL writes, migrations, role changes, or branch changes were performed.

### Recorded Flyway history

All eight recorded migrations have success = true in public.flyway_schema_history_admin:

| Version | Recorded script | Recorded checksum |
|---|---|---:|
| 1 | V1__baseline_schema_ownership.sql | -25580501 |
| 2 | V2__admin_control_plane_config.sql | -643793941 |
| 3 | V3__studio_navigation_management.sql | -1394930262 |
| 4 | V4__dedicated_admin_security_domain.sql | 588125449 |
| 5 | V5__admin_authentication_and_recovery.sql | 1547546191 |
| 6 | V6__admin_session_csrf.sql | 807552861 |
| 7 | V7__admin_privileged_access_and_audit_metadata.sql | 1878053991 |
| 8 | V8__admin_mfa_enrollment_session_purpose.sql | 77244278 |

These are database-recorded checksums, not source verification. The repository main tree and Phase B development branch tree both contain only Admin migration source files V1–V3. V4–V8 SQL has therefore not been recovered or checksum-compared; do not recreate those files from names, checksums, or inferred schema.

### Audit integrity and Java mapping

- The live public.admin_audit_events table requires non-null event_hash with no database default. It also stores actor_admin_id, correlation_id, outcome, and metadata_json.
- The database exposes prevent_admin_audit_mutation(), which raises an exception for audit mutation. Exact trigger bindings and event-hash canonicalization / generation contract still require source provenance.
- Current Java AuditLogEntity maps to audit_logs and uses actor_user_id; this does not match the inspected Admin table. A table-name-only remap would still be unsafe because it would omit the required hash and other audit semantics.
- Current Main application.yml still permits generic DATABASE_URL, DATABASE_USERNAME, and DATABASE_PASSWORD fallbacks. The dedicated-credential change exists only in the unmerged Phase B PR.

### Deployment and CI evidence

- Vercel currently has one linked Next.js project, musickh-ai, with app.musickh.com, admin.musickh.com, and studio.musickh.com attached. Its latest inspected deployment is READY, but that does not prove a dedicated Admin backend or production API cutover.
- The documentation PR preview deployment is READY; its GitHub Actions pull-request workflow for commit 71c32c86edeb757c66111fd95b0dba7f3cad4098 completed with conclusion success. This validates that documentation commit's workflow only, not the Java Admin service or production runtime.
- Phase A PR #5 remains Draft and is 18 commits ahead / 2 behind current Main. Phase B PR #7 remains Draft and is 8 commits ahead / 1 behind current Main. Both require reconciliation, fresh review, and fresh CI before merge.

### Updated release blockers

1. Recover authoritative V4–V8 SQL and compare each file against the recorded checksum.
2. Recover and verify the audit event-hash algorithm, append-only trigger attachment, and verification process.
3. Replace the incompatible Java audit entity/repository/controller with a schema-accurate, append-only implementation and tests.
4. Make dedicated Admin datasource credentials mandatory in the Java service and prove the resolved endpoint is the Admin project without exposing credentials.
5. Implement and test the complete Java Admin account, session, MFA, recovery, and RBAC lifecycle before enabling any Admin auth or routing cutover.
6. Reconcile Phase A / B against current Main and pass fresh CI.
7. Verify staging deployment, gateway reachability, backup/restore, canary, monitoring, and rollback before any production routing change.


## Phase B.5 — Java Admin migration and persistence source audit (2026-12-12)

Read-only inspection of the current Main source confirms additional blockers:

### Migration source mismatch

- Admin Service V1 source is a no-op `SELECT 1` baseline and its comment explicitly describes preserving 39 existing tables, including `alembic_version` at `0005_scoped_identities`. That is not evidence of a dedicated Admin schema baseline; the comment describes the legacy Python-domain schema shape.
- V2 creates `studio_control_plane_configs` and `studio_control_plane_versions`.
- V3 creates `studio_navigation_items` and `studio_navigation_versions`.
- These V1–V3 files do not explain the dedicated Admin identity schema recorded in Production Flyway history V4–V8. GitHub path history for the expected V4–V8 filenames returns no commits; only the migration directory's initial repository commit is present.
- Consequently, no V4–V8 SQL source can currently be recovered from the inspected Git repository history. The DB history's script names and integer checksums are insufficient to reconstruct authoritative migration SQL.

### Persistence and audit implementation mismatch

- `AuditLogEntity` maps `audit_logs` and `actor_user_id`, with no `event_hash`, `correlation_id`, `outcome`, or `metadata_json` fields.
- `AuditLogRepository` extends `JpaRepository`, exposing generic persistence operations that are incompatible with the database's append-only audit contract unless carefully restricted; the live table has a trigger rejecting UPDATE and DELETE.
- `AdminGovernanceController` exposes a `Page<AuditLogEntity>` directly and has no explicit DTO compatibility layer in the inspected controller.
- The Main Admin datasource still falls back to generic DATABASE_URL / DATABASE_USERNAME / DATABASE_PASSWORD. Flyway is enabled with baseline-on-migrate=true and baseline-version=0. This must be reviewed against the real schema provenance and must not be run against an unverified target.

### Phase B.5 decision

Do not write guessed V4–V8 migrations, do not remap the audit entity yet, and do not enable Hibernate/Flyway against Production. The next safe implementation work is to define Java domain interfaces and test contracts independently of the live schema, then implement repositories only after the authoritative migration source, hash algorithm, and exact Admin schema contract have been recovered. Existing Admin Production data and audit records must remain untouched.
