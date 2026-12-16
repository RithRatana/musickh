-- Restricts first-login MFA challenge sessions to enrollment endpoints only.
ALTER TABLE admin_sessions
    ADD COLUMN IF NOT EXISTS session_purpose VARCHAR(24) NOT NULL DEFAULT 'ADMIN';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'chk_admin_sessions_session_purpose'
          AND conrelid = 'admin_sessions'::regclass
    ) THEN
        ALTER TABLE admin_sessions
            ADD CONSTRAINT chk_admin_sessions_session_purpose
            CHECK (session_purpose IN ('ADMIN', 'MFA_ENROLLMENT'));
    END IF;
END
$$;
