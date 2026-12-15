-- ============================================================================
-- MusicKH AI — Least-Privilege Database Role & Grant Blueprint
-- ============================================================================
-- SAFETY:
--   * Do NOT execute automatically at startup or in CI.
--   * Review with DBA before applying to dedicated Neon / PostgreSQL instances.
--   * Replace <STRONG_DBA_MANAGED_PASSWORD> via secret manager at execution time.
--   * Preserves all existing tables and data; zero destructive changes.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- PART A: Dedicated Admin Database (`music-ai-admin`)
-- Run while connected to database `music-ai-admin` as DBA/owner.
-- ----------------------------------------------------------------------------
-- DO $$ BEGIN
--   IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'musickh_admin_svc') THEN
--     CREATE ROLE musickh_admin_svc LOGIN PASSWORD '<STRONG_DBA_MANAGED_PASSWORD>' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
--   END IF;
-- END $$;

REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO musickh_admin_svc;

-- Admin operational tables: least-privilege DML (no TRUNCATE, no DDL, no DROP)
GRANT SELECT, INSERT, UPDATE, DELETE ON
    admin_accounts,
    admin_roles,
    admin_permissions,
    admin_account_roles,
    admin_role_permissions,
    admin_sessions,
    admin_mfa_factors,
    admin_mfa_recovery_codes,
    admin_recovery_tokens,
    admin_invitations,
    admin_access_requests,
    admin_temporary_grants,
    admin_policies,
    admin_teams,
    admin_team_members,
    admin_navigation_groups,
    admin_navigation_items,
    admin_navigation_permissions,
    admin_navigation_translations,
    admin_ai_policies,
    admin_ai_evaluations,
    admin_ai_output_quality,
    admin_ai_models,
    admin_ai_model_versions,
    admin_ai_model_configs,
    admin_ai_model_tests,
    admin_ai_model_licenses
TO musickh_admin_svc;

-- Immutable Audit Logs: APPEND-ONLY (SELECT + INSERT only; NEVER UPDATE/DELETE)
REVOKE ALL ON admin_audit_events, admin_navigation_audit_logs FROM musickh_admin_svc;
GRANT SELECT, INSERT ON admin_audit_events, admin_navigation_audit_logs TO musickh_admin_svc;

-- Ensure Customer service role has ZERO access to Admin database
-- REVOKE ALL ON DATABASE "music-ai-admin" FROM musickh_customer_svc;
-- REVOKE ALL ON SCHEMA public FROM musickh_customer_svc;

-- ----------------------------------------------------------------------------
-- PART B: Customer Database (`music-ai`)
-- Run while connected to database `music-ai` as DBA/owner.
-- ----------------------------------------------------------------------------
-- DO $$ BEGIN
--   IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'musickh_customer_svc') THEN
--     CREATE ROLE musickh_customer_svc LOGIN PASSWORD '<STRONG_DBA_MANAGED_PASSWORD>' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
--   END IF;
-- END $$;

-- Ensure Admin service role has ZERO access to Customer database
-- REVOKE ALL ON DATABASE "music-ai" FROM musickh_admin_svc;
-- REVOKE ALL ON SCHEMA public FROM musickh_admin_svc;
