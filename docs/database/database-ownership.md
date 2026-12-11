# MusicKH AI — Database Ownership Map

## Physical database boundary

Customer and Admin data are hosted in separate Neon projects and must use separate credentials:

| Domain | Verified Neon project | Database | Application credential |
|---|---|---|---|
| Customer | `musickh` | `neondb` | `DATABASE_URL` / `PYTHON_DATABASE_URL` |
| Admin | `musickh-ai-admin` | `neondb` | `JAVA_DATABASE_JDBC_URL`, `JAVA_DATABASE_USERNAME`, `JAVA_DATABASE_PASSWORD` |

The project names above are the exact names observed in the connected Neon account. They differ from the logical database labels `music-ai` and `music-ai-admin` used in the platform architecture. Do not rename projects or databases as part of this isolation work.

**Hard boundary:** Java `admin-service` must never fall back to `DATABASE_URL` or `PYTHON_DATABASE_URL`. Its Admin-only environment file must be injected only into the Admin Service container. Do not add Admin DB credentials to the shared Contabo `.env` used by the Python API and worker.

Customer and Admin services must communicate through authenticated APIs/events, not cross-project SQL connections. Admin identities, sessions, RBAC and audit records remain in the Admin project. Customer roles and records remain in the Customer project.

## Service table ownership

### Customer project

| Service | Exclusive Owned Tables |
|---|---|
| `auth-service` | `users`, `accounts`, `sessions` |
| `user-service` | `user_profiles`, `abuse_reports` |
| `subscription-service` | `plans`, `subscriptions` |
| `payment-service` | `payments` |
| `credit-service` | `credits`, `credit_transactions` |
| `music-service` | `projects`, `songs`, `generation_jobs`, `conversion_jobs`, `separation_jobs`, `processing_events`, `audio_stems`, `uploaded_files`, `generated_files`, `voice_models`, `voice_model_authorizations` |
| `ai-orchestrator-service` | `ai_agents`, `ai_providers`, `ai_provider_secrets`, `ai_models`, `ai_tools`, `ai_workflows`, `ai_workflow_runs`, `ai_agent_executions`, `ai_conversations`, `ai_messages`, `ai_knowledge_sources`, `music_engines`, `music_engine_secrets`, `ai_provider_usage_ledger` |
| `notification-service` | `notifications` |
| `analytics-service` | Read-only analytical queries |
| `services/python/*` | Zero direct DB writes; stateless inference + S3/R2 + event callbacks |

### Admin project

| Service | Exclusive Owned Tables |
|---|---|
| `admin-service` and Admin authentication authority | `admin_accounts`, `admin_sessions`, `admin_roles`, `admin_permissions`, `admin_account_roles`, `admin_role_permissions`, `admin_invitations`, `admin_access_requests`, `admin_mfa_factors`, `admin_mfa_recovery_codes`, `admin_recovery_tokens`, `admin_temporary_grants`, `admin_policies`, `admin_audit_events` |
| Admin Studio control plane | `studio_control_plane_configs`, `studio_control_plane_versions`, `studio_navigation_items`, `studio_navigation_versions` |
| Admin migrations | `flyway_schema_history_admin` |

## Migration and schema compatibility

The Admin production branch currently records Flyway versions V1–V8. The repository snapshot inspected for this audit contains only V1–V3. Restore and verify the exact V4–V8 migration sources before running Flyway against any persistent Admin branch.

The Java Admin Service also currently maps JPA entities to `audit_logs` and `service_ownership_registry`, while those table names were not present in the inspected Admin production schema (which contains `admin_audit_events`). Resolve this mapping/schema mismatch before enabling Java Admin routes against the persistent Admin database.

Never reset, drop, truncate, or baseline the existing Admin database to hide migration drift. Preserve existing Admin accounts, sessions, MFA enrollment, RBAC and audit history.
