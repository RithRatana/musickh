"""SQLAlchemy ORM models for database-driven Studio Navigation Management."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any, List, Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, Index, Integer, JSON, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class StudioNavigationItem(Base):
    __tablename__ = "studio_navigation_items"
    __table_args__ = (
        Index("idx_studio_nav_parent_order", "parent_id", "display_order"),
        Index("idx_studio_nav_status_visible", "status", "is_visible", "is_archived"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    menu_key: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    parent_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("studio_navigation_items.id", ondelete="SET NULL"),
        nullable=True,
    )
    label_en: Mapped[str] = mapped_column(String(120), nullable=False)
    label_km: Mapped[str] = mapped_column(String(160), nullable=False)
    description_en: Mapped[str] = mapped_column(Text, default="", nullable=False)
    description_km: Mapped[str] = mapped_column(Text, default="", nullable=False)
    icon: Mapped[str] = mapped_column(String(64), default="LayoutDashboard", nullable=False)
    route_path: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    is_external: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    display_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_visible: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    visibility_scope: Mapped[str] = mapped_column(String(32), default="authenticated", nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="ACTIVE", nullable=False)
    required_feature_key: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    required_permission: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    required_plan: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    allowed_roles: Mapped[List[str]] = mapped_column(JSON, default=lambda: ["user", "admin"], nullable=False)
    is_archived: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_by: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), nullable=True)
    updated_by: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False)


class StudioNavigationVersion(Base):
    __tablename__ = "studio_navigation_versions"
    __table_args__ = (
        Index("idx_studio_nav_versions_published", "is_published", "version"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    version: Mapped[int] = mapped_column(Integer, unique=True, nullable=False)
    is_published: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    snapshot_json: Mapped[Any] = mapped_column(JSON, nullable=False)
    change_summary: Mapped[str] = mapped_column(String(400), default="", nullable=False)
    published_by: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
