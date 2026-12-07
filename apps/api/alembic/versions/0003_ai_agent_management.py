"""Add AI Agent Management System tables (11 additive tables).

Revision ID: 0003_ai_agent_management
Revises: 0002_full_song_voice_conversion
Create Date: 2026-12-02 23:20:00
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0003_ai_agent_management"
down_revision = "0002_full_song_voice_conversion"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "ai_providers",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("slug", sa.String(64), nullable=False, unique=True),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("provider_kind", sa.String(32), nullable=False),
        sa.Column("api_base_url", sa.String(512), nullable=True),
        sa.Column("status", sa.String(24), nullable=False, server_default="configured"),
        sa.Column("enabled", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("default_model_id", sa.String(128), nullable=True),
        sa.Column("fallback_provider_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("ai_providers.id", ondelete="SET NULL"), nullable=True),
        sa.Column("request_limit_per_minute", sa.Integer(), nullable=False, server_default="60"),
        sa.Column("monthly_budget_usd", sa.Float(), nullable=False, server_default="50.0"),
        sa.Column("avg_latency_ms", sa.Float(), nullable=True),
        sa.Column("error_rate", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("last_tested_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_error", sa.Text(), nullable=True),
        sa.Column("config_json", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_ai_providers_slug", "ai_providers", ["slug"])
    op.create_index("ix_ai_providers_provider_kind", "ai_providers", ["provider_kind"])
    op.create_index("ix_ai_providers_status", "ai_providers", ["status"])

    op.create_table(
        "ai_provider_secrets",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("provider_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("ai_providers.id", ondelete="CASCADE"), nullable=False, unique=True),
        sa.Column("ciphertext_b64", sa.Text(), nullable=False),
        sa.Column("nonce_b64", sa.String(64), nullable=False),
        sa.Column("key_version", sa.String(32), nullable=False, server_default="v1"),
        sa.Column("key_hint", sa.String(32), nullable=False),
        sa.Column("rotated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )

    op.create_table(
        "ai_models",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("provider_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("ai_providers.id", ondelete="CASCADE"), nullable=False),
        sa.Column("model_id", sa.String(128), nullable=False),
        sa.Column("display_name", sa.String(160), nullable=False),
        sa.Column("model_type", sa.String(32), nullable=False, server_default="chat"),
        sa.Column("capabilities_json", sa.JSON(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("context_window", sa.Integer(), nullable=False, server_default="128000"),
        sa.Column("input_formats_json", sa.JSON(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("output_formats_json", sa.JSON(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("pricing_json", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("availability", sa.String(24), nullable=False, server_default="configured"),
        sa.Column("status", sa.String(24), nullable=False, server_default="configured"),
        sa.Column("version", sa.String(32), nullable=False, server_default="1.0"),
        sa.Column("metrics_json", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("provider_id", "model_id", name="uq_ai_models_provider_model"),
    )
    op.create_index("ix_ai_models_provider_id", "ai_models", ["provider_id"])
    op.create_index("ix_ai_models_model_id", "ai_models", ["model_id"])
    op.create_index("ix_ai_models_status", "ai_models", ["status"])

    op.create_table(
        "ai_agents",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("slug", sa.String(80), nullable=False, unique=True),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("category", sa.String(48), nullable=False),
        sa.Column("capabilities_json", sa.JSON(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("supported_providers_json", sa.JSON(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("supported_models_json", sa.JSON(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("default_provider_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("ai_providers.id", ondelete="SET NULL"), nullable=True),
        sa.Column("default_model_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("ai_models.id", ondelete="SET NULL"), nullable=True),
        sa.Column("system_instructions", sa.Text(), nullable=False, server_default=""),
        sa.Column("tool_permissions_json", sa.JSON(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("access_scope", sa.String(32), nullable=False, server_default="admin_only"),
        sa.Column("usage_limit_per_hour", sa.Integer(), nullable=False, server_default="100"),
        sa.Column("cost_limit_usd_per_day", sa.Float(), nullable=False, server_default="10.0"),
        sa.Column("timeout_seconds", sa.Integer(), nullable=False, server_default="60"),
        sa.Column("max_retries", sa.Integer(), nullable=False, server_default="2"),
        sa.Column("enabled", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("status", sa.String(24), nullable=False, server_default="configured"),
        sa.Column("version", sa.String(32), nullable=False, server_default="1.0.0"),
        sa.Column("health_status", sa.String(24), nullable=False, server_default="unknown"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_ai_agents_slug", "ai_agents", ["slug"])
    op.create_index("ix_ai_agents_category", "ai_agents", ["category"])
    op.create_index("ix_ai_agents_status", "ai_agents", ["status"])

    op.create_table(
        "ai_tools",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("slug", sa.String(80), nullable=False, unique=True),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("input_schema_json", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("output_schema_json", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("required_permissions_json", sa.JSON(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("requires_approval", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("timeout_seconds", sa.Integer(), nullable=False, server_default="30"),
        sa.Column("enabled", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_ai_tools_slug", "ai_tools", ["slug"])

    op.create_table(
        "ai_workflows",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("slug", sa.String(80), nullable=False, unique=True),
        sa.Column("name", sa.String(140), nullable=False),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("version", sa.String(32), nullable=False, server_default="1.0.0"),
        sa.Column("steps_json", sa.JSON(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("approval_checkpoints_json", sa.JSON(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("enabled", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("is_template", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_ai_workflows_slug", "ai_workflows", ["slug"])

    op.create_table(
        "ai_conversations",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("owner_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("title", sa.String(200), nullable=False, server_default="New Command Session"),
        sa.Column("mode", sa.String(32), nullable=False, server_default="ask"),
        sa.Column("selected_agent_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("ai_agents.id", ondelete="SET NULL"), nullable=True),
        sa.Column("selected_provider_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("ai_providers.id", ondelete="SET NULL"), nullable=True),
        sa.Column("selected_model_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("ai_models.id", ondelete="SET NULL"), nullable=True),
        sa.Column("auto_delegate", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("context_json", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_ai_conversations_owner_user_id", "ai_conversations", ["owner_user_id"])

    op.create_table(
        "ai_messages",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("conversation_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("ai_conversations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("role", sa.String(24), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("attachments_json", sa.JSON(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("metadata_json", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_ai_messages_conversation_id", "ai_messages", ["conversation_id"])

    op.create_table(
        "ai_workflow_runs",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("workflow_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("ai_workflows.id", ondelete="CASCADE"), nullable=False),
        sa.Column("triggered_by_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("status", sa.String(24), nullable=False, server_default="queued"),
        sa.Column("step_results_json", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_ai_workflow_runs_workflow_id", "ai_workflow_runs", ["workflow_id"])
    op.create_index("ix_ai_workflow_runs_status", "ai_workflow_runs", ["status"])

    op.create_table(
        "ai_agent_executions",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("conversation_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("ai_conversations.id", ondelete="SET NULL"), nullable=True),
        sa.Column("workflow_run_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("ai_workflow_runs.id", ondelete="SET NULL"), nullable=True),
        sa.Column("agent_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("ai_agents.id", ondelete="SET NULL"), nullable=True),
        sa.Column("provider_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("ai_providers.id", ondelete="SET NULL"), nullable=True),
        sa.Column("model_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("ai_models.id", ondelete="SET NULL"), nullable=True),
        sa.Column("actor_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("task_mode", sa.String(32), nullable=False, server_default="ask"),
        sa.Column("status", sa.String(24), nullable=False, server_default="queued"),
        sa.Column("latency_ms", sa.Integer(), nullable=True),
        sa.Column("input_tokens", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("output_tokens", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("estimated_cost_usd", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("correlation_id", sa.String(128), nullable=True),
        sa.Column("approval_id", sa.String(128), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("trace_json", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_ai_agent_executions_conversation_id", "ai_agent_executions", ["conversation_id"])
    op.create_index("ix_ai_agent_executions_workflow_run_id", "ai_agent_executions", ["workflow_run_id"])
    op.create_index("ix_ai_agent_executions_agent_id", "ai_agent_executions", ["agent_id"])
    op.create_index("ix_ai_agent_executions_status", "ai_agent_executions", ["status"])
    op.create_index("ix_ai_agent_executions_correlation_id", "ai_agent_executions", ["correlation_id"])

    op.create_table(
        "ai_knowledge_sources",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("slug", sa.String(80), nullable=False, unique=True),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("category", sa.String(48), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("access_scope", sa.String(32), nullable=False, server_default="admin_only"),
        sa.Column("version", sa.String(32), nullable=False, server_default="1.0.0"),
        sa.Column("enabled", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("updated_by_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_ai_knowledge_sources_slug", "ai_knowledge_sources", ["slug"])
    op.create_index("ix_ai_knowledge_sources_category", "ai_knowledge_sources", ["category"])


def downgrade() -> None:
    for tbl in (
        "ai_knowledge_sources",
        "ai_agent_executions",
        "ai_workflow_runs",
        "ai_messages",
        "ai_conversations",
        "ai_workflows",
        "ai_tools",
        "ai_agents",
        "ai_models",
        "ai_provider_secrets",
        "ai_providers",
    ):
        op.drop_table(tbl)
