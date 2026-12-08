-- Dedicated Admin control-plane schema. This migration is additive and never
-- references customer tables, schemas, databases, APIs, or credentials.
CREATE TABLE IF NOT EXISTS admin_accounts (
    id UUID PRIMARY KEY,
    email VARCHAR(320) NOT NULL UNIQUE,
    display_name VARCHAR(160) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'INVITED',
    mfa_required BOOLEAN NOT NULL DEFAULT TRUE,
    mfa_enrolled_at TIMESTAMPTZ NULL,
    failed_login_count INTEGER NOT NULL DEFAULT 0,
    locked_until TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_admin_account_status CHECK (status IN ('INVITED','ACTIVE','SUSPENDED','DISABLED'))
);

CREATE TABLE IF NOT EXISTS admin_roles (
    id UUID PRIMARY KEY,
    role_key VARCHAR(80) NOT NULL UNIQUE,
    description VARCHAR(400) NOT NULL,
    is_system_role BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE TABLE IF NOT EXISTS admin_permissions (
    id UUID PRIMARY KEY,
    permission_key VARCHAR(160) NOT NULL UNIQUE,
    description VARCHAR(400) NOT NULL
);
CREATE TABLE IF NOT EXISTS admin_account_roles (
    admin_id UUID NOT NULL REFERENCES admin_accounts(id),
    role_id UUID NOT NULL REFERENCES admin_roles(id),
    granted_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (admin_id, role_id)
);
CREATE TABLE IF NOT EXISTS admin_role_permissions (
    role_id UUID NOT NULL REFERENCES admin_roles(id),
    permission_id UUID NOT NULL REFERENCES admin_permissions(id),
    PRIMARY KEY (role_id, permission_id)
);
CREATE TABLE IF NOT EXISTS admin_sessions (
    id UUID PRIMARY KEY,
    admin_id UUID NOT NULL REFERENCES admin_accounts(id),
    token_hash VARCHAR(128) NOT NULL UNIQUE,
    ip_address VARCHAR(64),
    user_agent VARCHAR(512),
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS admin_mfa_factors (
    id UUID PRIMARY KEY,
    admin_id UUID NOT NULL REFERENCES admin_accounts(id),
    factor_type VARCHAR(32) NOT NULL,
    secret_ciphertext TEXT NOT NULL,
    enrolled_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    revoked_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS admin_invitations (
    id UUID PRIMARY KEY,
    email VARCHAR(320) NOT NULL,
    invitation_token_hash VARCHAR(128) NOT NULL UNIQUE,
    invited_by UUID NOT NULL REFERENCES admin_accounts(id),
    expires_at TIMESTAMPTZ NOT NULL,
    accepted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS admin_access_requests (
    id UUID PRIMARY KEY,
    admin_id UUID NOT NULL REFERENCES admin_accounts(id),
    requested_permission VARCHAR(160) NOT NULL,
    reason VARCHAR(1000) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    approved_by UUID REFERENCES admin_accounts(id),
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS admin_policies (
    id UUID PRIMARY KEY,
    policy_key VARCHAR(120) NOT NULL,
    version INTEGER NOT NULL,
    policy_json TEXT NOT NULL,
    approved_by UUID REFERENCES admin_accounts(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (policy_key, version)
);
CREATE TABLE IF NOT EXISTS admin_audit_events (
    id UUID PRIMARY KEY,
    actor_admin_id UUID REFERENCES admin_accounts(id),
    action VARCHAR(120) NOT NULL,
    target_type VARCHAR(80),
    target_id VARCHAR(120),
    ip_address VARCHAR(64),
    event_hash VARCHAR(64) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_admin_audit_events_created ON admin_audit_events (created_at DESC);

-- Append-only audit boundary in the dedicated Admin database.
CREATE OR REPLACE FUNCTION prevent_admin_audit_mutation() RETURNS trigger AS $$
BEGIN RAISE EXCEPTION 'admin audit events are immutable'; END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS admin_audit_events_immutable ON admin_audit_events;
CREATE TRIGGER admin_audit_events_immutable
BEFORE UPDATE OR DELETE ON admin_audit_events
FOR EACH ROW EXECUTE FUNCTION prevent_admin_audit_mutation();
