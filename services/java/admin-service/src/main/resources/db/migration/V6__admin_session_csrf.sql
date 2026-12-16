ALTER TABLE admin_sessions ADD COLUMN IF NOT EXISTS csrf_token_hash VARCHAR(128);
