-- Independent Admin authentication data. No Customer tables or credentials.
CREATE TABLE IF NOT EXISTS admin_mfa_recovery_codes (
    id UUID PRIMARY KEY,
    admin_id UUID NOT NULL REFERENCES admin_accounts(id),
    code_hash VARCHAR(255) NOT NULL,
    used_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_admin_mfa_recovery_admin ON admin_mfa_recovery_codes (admin_id, used_at);

CREATE TABLE IF NOT EXISTS admin_recovery_tokens (
    id UUID PRIMARY KEY,
    admin_id UUID NOT NULL REFERENCES admin_accounts(id),
    token_hash VARCHAR(128) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_admin_recovery_token_expiry ON admin_recovery_tokens (expires_at, used_at);

INSERT INTO admin_roles (id, role_key, description, is_system_role)
VALUES
    (gen_random_uuid(), 'SUPER_ADMIN', 'Full Admin control-plane governance', TRUE),
    (gen_random_uuid(), 'ADMIN', 'Scoped Admin operations', TRUE)
ON CONFLICT (role_key) DO NOTHING;

INSERT INTO admin_permissions (id, permission_key, description)
VALUES
    (gen_random_uuid(), 'admin.accounts.view', 'View Admin accounts'),
    (gen_random_uuid(), 'admin.accounts.manage', 'Invite and manage Admin accounts'),
    (gen_random_uuid(), 'admin.roles.manage', 'Manage Admin roles and permissions'),
    (gen_random_uuid(), 'admin.audit.view', 'View Admin audit events'),
    (gen_random_uuid(), 'admin.mfa.manage', 'Manage Admin MFA and recovery')
ON CONFLICT (permission_key) DO NOTHING;

INSERT INTO admin_role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM admin_roles r CROSS JOIN admin_permissions p
WHERE r.role_key = 'SUPER_ADMIN'
ON CONFLICT DO NOTHING;

INSERT INTO admin_role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM admin_roles r JOIN admin_permissions p
  ON p.permission_key IN ('admin.accounts.view', 'admin.audit.view', 'admin.mfa.manage')
WHERE r.role_key = 'ADMIN'
ON CONFLICT DO NOTHING;
