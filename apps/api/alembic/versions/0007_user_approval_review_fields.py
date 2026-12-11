"""Add approval review metadata columns to users table (idempotent).

Revision ID: 0007_user_approval_review_fields
Revises: 0006_user_approval_status
Create Date: 2026-12-11 10:15:00
"""

from __future__ import annotations

from alembic import op

revision = "0007_user_approval_review_fields"
down_revision = "0006_user_approval_status"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS approval_reviewed_by UUID NULL")
    op.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS approval_reviewed_at TIMESTAMPTZ NULL")
    op.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS approval_rejection_reason VARCHAR(500) NULL")


def downgrade() -> None:
    op.execute("ALTER TABLE users DROP COLUMN IF EXISTS approval_rejection_reason")
    op.execute("ALTER TABLE users DROP COLUMN IF EXISTS approval_reviewed_at")
    op.execute("ALTER TABLE users DROP COLUMN IF EXISTS approval_reviewed_by")
