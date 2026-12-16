"""Add full-song singing voice conversion tables and columns.

Revision ID: 0002_full_song_voice_conversion
Revises: 0001_initial_schema
Create Date: 2026-12-02 08:15:00
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0002_full_song_voice_conversion"
down_revision = "0001_initial_schema"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("voice_models", sa.Column("owner_name", sa.String(120), nullable=False, server_default="MusicKH AI Studio"))
    op.add_column("voice_models", sa.Column("model_type", sa.String(48), nullable=False, server_default="rvc_v2"))
    op.add_column("voice_models", sa.Column("supports_reference_audio", sa.Boolean(), nullable=False, server_default=sa.text("true")))
    op.add_column("voice_models", sa.Column("min_reference_seconds", sa.Integer(), nullable=False, server_default="15"))
    op.add_column("voice_models", sa.Column("max_reference_seconds", sa.Integer(), nullable=False, server_default="60"))
    op.add_column("voice_models", sa.Column("capabilities_json", sa.JSON(), nullable=False, server_default=sa.text("'{}'")))

    op.add_column("conversion_jobs", sa.Column("reference_file_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("uploaded_files.id", ondelete="SET NULL"), nullable=True))
    op.add_column("conversion_jobs", sa.Column("stage", sa.String(48), nullable=False, server_default="queued"))
    op.add_column("conversion_jobs", sa.Column("output_mode", sa.String(32), nullable=False, server_default="final_mix"))
    op.add_column("conversion_jobs", sa.Column("visibility", sa.String(16), nullable=False, server_default="private"))
    op.add_column("conversion_jobs", sa.Column("settings_json", sa.JSON(), nullable=False, server_default=sa.text("'{}'")))
    op.add_column("conversion_jobs", sa.Column("voice_authorization_confirmed", sa.Boolean(), nullable=False, server_default=sa.text("false")))
    op.add_column("conversion_jobs", sa.Column("original_audio_rights_confirmed", sa.Boolean(), nullable=False, server_default=sa.text("false")))
    op.add_column("conversion_jobs", sa.Column("retry_count", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("conversion_jobs", sa.Column("original_vocals_file_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("generated_files.id", ondelete="SET NULL"), nullable=True))
    op.add_column("conversion_jobs", sa.Column("original_instrumental_file_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("generated_files.id", ondelete="SET NULL"), nullable=True))
    op.add_column("conversion_jobs", sa.Column("converted_vocals_file_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("generated_files.id", ondelete="SET NULL"), nullable=True))
    op.add_column("conversion_jobs", sa.Column("stems_zip_file_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("generated_files.id", ondelete="SET NULL"), nullable=True))

    op.create_table(
        "voice_model_authorizations",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("voice_model_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("voice_models.id", ondelete="CASCADE"), nullable=False),
        sa.Column("conversion_job_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("conversion_jobs.id", ondelete="SET NULL"), nullable=True),
        sa.Column("authorization_type", sa.String(64), nullable=False, server_default="licensed_model_use"),
        sa.Column("voice_rights_confirmed", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("source_audio_rights_confirmed", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("attestation_text", sa.Text(), nullable=False),
        sa.Column("ip_address", sa.String(64), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_vma_user_id", "voice_model_authorizations", ["user_id"])
    op.create_index("ix_vma_voice_model_id", "voice_model_authorizations", ["voice_model_id"])

    op.create_table(
        "audio_stems",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("conversion_job_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("conversion_jobs.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("stem_role", sa.String(48), nullable=False),
        sa.Column("generated_file_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("generated_files.id", ondelete="CASCADE"), nullable=False),
        sa.Column("duration_seconds", sa.Float(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_audio_stems_job_id", "audio_stems", ["conversion_job_id"])

    op.create_table(
        "processing_events",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("conversion_job_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("conversion_jobs.id", ondelete="CASCADE"), nullable=False),
        sa.Column("stage", sa.String(48), nullable=False),
        sa.Column("progress", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("message", sa.String(512), nullable=False),
        sa.Column("metadata_json", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_processing_events_job_id", "processing_events", ["conversion_job_id"])

    op.create_table(
        "abuse_reports",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("reporter_user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("target_job_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("conversion_jobs.id", ondelete="SET NULL"), nullable=True),
        sa.Column("target_voice_model_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("voice_models.id", ondelete="SET NULL"), nullable=True),
        sa.Column("reason", sa.String(120), nullable=False),
        sa.Column("details", sa.Text(), nullable=False),
        sa.Column("status", sa.String(32), nullable=False, server_default="open"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_abuse_reports_reporter", "abuse_reports", ["reporter_user_id"])


def downgrade() -> None:
    op.drop_table("abuse_reports")
    op.drop_table("processing_events")
    op.drop_table("audio_stems")
    op.drop_table("voice_model_authorizations")

    for col in [
        "stems_zip_file_id",
        "converted_vocals_file_id",
        "original_instrumental_file_id",
        "original_vocals_file_id",
        "retry_count",
        "original_audio_rights_confirmed",
        "voice_authorization_confirmed",
        "settings_json",
        "visibility",
        "output_mode",
        "stage",
        "reference_file_id",
    ]:
        op.drop_column("conversion_jobs", col)

    for col in [
        "capabilities_json",
        "max_reference_seconds",
        "min_reference_seconds",
        "supports_reference_audio",
        "model_type",
        "owner_name",
    ]:
        op.drop_column("voice_models", col)
