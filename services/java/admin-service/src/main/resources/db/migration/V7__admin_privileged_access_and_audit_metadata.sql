ALTER TABLE admin_audit_events ADD COLUMN IF NOT EXISTS correlation_id VARCHAR(128);
ALTER TABLE admin_audit_events ADD COLUMN IF NOT EXISTS outcome VARCHAR(32) NOT NULL DEFAULT 'SUCCESS';
ALTER TABLE admin_audit_events ADD COLUMN IF NOT EXISTS metadata_json TEXT;

CREATE TABLE IF NOT EXISTS admin_temporary_grants (
    id UUID PRIMARY KEY,
    admin_id UUID NOT NULL REFERENCES admin_accounts(id),
    permission_key VARCHAR(160) NOT NULL,
    reason VARCHAR(1000) NOT NULL,
    granted_by UUID NOT NULL REFERENCES admin_accounts(id),
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_admin_temporary_grants_active ON admin_temporary_grants (admin_id, expires_at, revoked_at);

ALTER TABLE admin_access_requests DROP CONSTRAINT IF EXISTS chk_admin_access_request_status;
ALTER TABLE admin_access_requests ADD CONSTRAINT chk_admin_access_request_status CHECK (status IN ('PENDING','APPROVED','REJECTED','EXPIRED','REVOKED'));
