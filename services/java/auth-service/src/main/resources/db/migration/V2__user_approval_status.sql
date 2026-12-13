-- Additive, non-destructive Flyway migration adding user approval_status
-- Preserves all existing users as APPROVED; new OAuth signups set PENDING_APPROVAL explicitly.

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS approval_status VARCHAR(32) NOT NULL DEFAULT 'APPROVED';

CREATE INDEX IF NOT EXISTS idx_users_approval_status ON users (approval_status);
