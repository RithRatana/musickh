"""Add takedown_requests table for copyright / voice-rights intake (additive).

Revision ID: 0010_takedown_requests
Revises: 0009_real_rvc_voice_model_names
Create Date: 2026-12-11

Additive only: creates a new table; never touches voice_models rows,
migration 0008, or any existing data. Fully reversible via drop_table.
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0010_takedown_requests"
down_revision = "0009_real_rvc_voice_model_names"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "takedown_requests",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("reporter_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("reporter_name", sa.String(length=200), nullable=False),
        sa.Column("reporter_email", sa.String(length=320), nullable=False, index=True),
        sa.Column("target_type", sa.String(length=48), nullable=False),
        sa.Column("target_reference", sa.String(length=256), nullable=False),
        sa.Column("target_voice_model_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("voice_models.id", ondelete="SET NULL"), nullable=True),
        sa.Column("claim", sa.Text(), nullable=False),
        sa.Column("good_faith_confirmed", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="received", index=True),
        sa.Column("reviewer_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("review_notes", sa.Text(), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("action_taken", sa.String(length=120), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )


def downgrade() -> None:
    op.drop_table("takedown_requests")
