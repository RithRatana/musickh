"""Add Dual AI Provider Architecture tables (music_engines, music_engine_secrets, ai_provider_usage_ledger).

Revision ID: 0004_dual_ai_providers
Revises: 0003_ai_agent_management
Create Date: 2026-12-02 23:45:00
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0004_dual_ai_providers"
down_revision = "0003_ai_agent_management"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "music_engines",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("slug", sa.String(64), nullable=False, unique=True),
        sa.Column("name", sa.String(140), nullable=False),
        sa.Column("engine_kind", sa.String(40), nullable=False),
        sa.Column("api_base_url", sa.String(512), nullable=True),
        sa.Column("docs_url", sa.String(512), nullable=True),
        sa.Column("auth_method", sa.String(48), nullable=False, server_default="api_key"),
        sa.Column("default_model_id", sa.String(128), nullable=True),
        sa.Column("fallback_engine_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("music_engines.id", ondelete="SET NULL"), nullable=True),
        sa.Column("status", sa.String(24), nullable=False, server_default="not_configured"),
        sa.Column("enabled", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("is_primary", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("user_selectable", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("supports_vocals", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("supports_male_vocal", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("supports_female_vocal", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("supports_instrumental", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("supports_lyrics", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("supported_languages_json", sa.JSON(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("khmer_singing_status", sa.String(24), nullable=False, server_default="untested"),
        sa.Column("max_duration_seconds", sa.Integer(), nullable=False, server_default="180"),
        sa.Column("audio_formats_json", sa.JSON(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("allowed_plans_json", sa.JSON(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("credits_per_generation", sa.Integer(), nullable=False, server_default="10"),
        sa.Column("estimated_cost_usd", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("rate_limit_per_minute", sa.Integer(), nullable=False, server_default="20"),
        sa.Column("concurrency_limit", sa.Integer(), nullable=False, server_default="2"),
        sa.Column("monthly_budget_usd", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("spent_usd", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("avg_latency_ms", sa.Float(), nullable=True),
        sa.Column("error_rate", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("last_tested_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_error", sa.Text(), nullable=True),
        sa.Column("config_json", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_music_engines_slug", "music_engines", ["slug"])
    op.create_index("ix_music_engines_engine_kind", "music_engines", ["engine_kind"])
    op.create_index("ix_music_engines_status", "music_engines", ["status"])

    op.create_table(
        "music_engine_secrets",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("engine_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("music_engines.id", ondelete="CASCADE"), nullable=False, unique=True),
        sa.Column("ciphertext_b64", sa.Text(), nullable=False),
        sa.Column("nonce_b64", sa.String(64), nullable=False),
        sa.Column("key_version", sa.String(32), nullable=False, server_default="hmac-ctr-v1"),
        sa.Column("key_hint", sa.String(32), nullable=False),
        sa.Column("rotated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )

    op.create_table(
        "ai_provider_usage_ledger",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("domain", sa.String(24), nullable=False),
        sa.Column("provider_slug", sa.String(64), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("job_id", sa.String(128), nullable=True),
        sa.Column("idempotency_key", sa.String(160), nullable=False, unique=True),
        sa.Column("reserved_usd", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("actual_usd", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("credits_charged", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("status", sa.String(24), nullable=False, server_default="reserved"),
        sa.Column("latency_ms", sa.Integer(), nullable=True),
        sa.Column("error_code", sa.String(64), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_ai_provider_usage_ledger_domain", "ai_provider_usage_ledger", ["domain"])
    op.create_index("ix_ai_provider_usage_ledger_provider_slug", "ai_provider_usage_ledger", ["provider_slug"])
    op.create_index("ix_ai_provider_usage_ledger_status", "ai_provider_usage_ledger", ["status"])


def downgrade() -> None:
    op.drop_table("ai_provider_usage_ledger")
    op.drop_table("music_engine_secrets")
    op.drop_table("music_engines")
