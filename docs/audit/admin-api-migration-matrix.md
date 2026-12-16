# Admin API Migration Matrix — Phase 3C.2

The Java adapter remains opt-in. Existing Python routes remain available for rollback and have not been deleted.

| Existing Python endpoint | Java replacement | Frontend caller | Status | Evidence / remaining dependency |
|---|---|---|---|---|
| `POST /api/v1/admin/auth/login` | `POST /api/v1/admin/auth/login` | `apps/web/src/app/admin/login/page.tsx` via `adminApiFetch` | PARTIAL | Java BCrypt/session flow tested with MockMvc; adapter disabled by default |
| `POST /api/v1/admin/auth/logout` | `POST /api/v1/admin/auth/logout` | `AdminShell.tsx` via `adminApiFetch` | PARTIAL | Revocation and CSRF tested locally; Python remains default |
| `GET /api/v1/admin/auth/me` | `GET /api/v1/admin/auth/me` | `AdminShell.tsx` via `adminApiFetch` | PARTIAL | Java session filter tested; full frontend cutover pending |
| `POST /api/v1/admin/auth/recovery/request` | `POST /api/v1/admin/auth/recovery/request` | Admin login recovery view | PARTIAL | Token persistence exists; delivery channel is not configured |
| `GET /api/v1/admin/admin-accounts` | `GET /api/v1/admin/accounts` | Existing Admin account views | PARTIAL | Java API exists; frontend account pages still use Python |
| `POST /api/v1/admin/admin-accounts/invitations` | `POST /api/v1/admin/accounts/invite` | Existing invitation view | PARTIAL | Java invitation persistence exists; acceptance/delivery pending |
| `PATCH /api/v1/admin/admin-accounts/{id}/status` | `PATCH /api/v1/admin/accounts/{id}/status` | Existing lifecycle view | PARTIAL | Java status API exists and revokes sessions for suspended/disabled accounts |
| `GET /api/v1/admin/admin-accounts/sessions` | Not implemented | Admin session view | BLOCKED | Java session persistence exists; list/revoke management API pending |
| `GET /api/v1/admin/admin-accounts/audit-logs` | `GET /api/v1/admin/audit-logs` | Audit view | PARTIAL | Java audit read API exists; route/client cutover pending |
| `POST /api/v1/admin/account/mfa/*` | `POST /api/v1/admin/auth/mfa/enroll`, `/verify` | MFA account view | PARTIAL | Java TOTP/encrypted-secret flow exists; frontend cutover and PostgreSQL verification pending |
| Roles, permissions, JIT, privileged access | Not implemented | Admin & Access Management views | BLOCKED | Schema foundation exists; Java CRUD/workflow APIs pending |
| All remaining Admin console endpoints | Not implemented | Existing Admin sections | NOT MIGRATED | Continue strangler migration after security cutover tests |

## Runtime dependencies still present

The Python Admin routes continue to use Customer-owned `users`, `sessions`, `audit_logs`, and `system_settings`. This is intentional until replacement coverage and owner-approved cutover are complete.
