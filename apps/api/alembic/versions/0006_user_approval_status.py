"""Add approval_status column to users table (idempotent for existing Neon/prod DBs).

Revision ID: 0006_user_approval_status
Revises: 0005_scoped_identities
Create Date: 2026-12-07 21:50:00
"""

from __future__ import annotations

from alembic import op

revision = "0006_user_approval_status"
down_revision = "0005_scoped_identities"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS approval_status VARCHAR(32) NOT NULL DEFAULT 'APPROVED'"
    )
    op.execute(
        "CREATE INDEX IF NOT EXISTS ix_users_approval_status ON users (approval_status)"
    )


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS ix_users_approval_status")
    op.execute("ALTER TABLE users DROP COLUMN IF EXISTS approval_status")
