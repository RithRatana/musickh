"""Scope user uniqueness by (email, role) so User and Admin identities remain strictly isolated.

Revision ID: 0005_scoped_identities
Revises: 0004_dual_ai_providers
Create Date: 2026-12-02 23:55:00
"""

from __future__ import annotations

from alembic import op

revision = "0005_scoped_identities"
down_revision = "0004_dual_ai_providers"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_constraint("users_email_key", "users", type_="unique")
    op.create_unique_constraint("uq_users_email_role", "users", ["email", "role"])


def downgrade() -> None:
    op.drop_constraint("uq_users_email_role", "users", type_="unique")
    op.create_unique_constraint("users_email_key", "users", ["email"])
