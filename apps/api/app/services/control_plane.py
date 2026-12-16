"""Centralized, versioned, audit-logged Admin Control Plane service."""

from __future__ import annotations

import copy
import threading
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Literal, Optional

from fastapi import HTTPException, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.all_models import AuditLog, SystemSetting, User

CURRENT_CONFIG_KEY = "studio.control_plane.current"
HISTORY_CONFIG_KEY = "studio.control_plane.history"

_CP_CACHE_TTL_SECONDS = 15.0
_CP_CACHE_LOCK = threading.Lock()
_CP_CACHE_DATA: Optional[Dict[str, Any]] = None
_CP_CACHE_EXPIRES_AT: float = 0.0


def invalidate_control_plane_cache() -> None:
    global _CP_CACHE_DATA, _CP_CACHE_EXPIRES_AT
    with _CP_CACHE_LOCK:
        _CP_CACHE_DATA = None
        _CP_CACHE_EXPIRES_AT = 0.0

KNOWN_TOOL_IDS = (
    "ai_music_generator",
    "lyrics_generator",
    "instrumental_generator",
    "song_extension",
    "music_remix",
    "music_cover_generator",
    "voice_cloning",
    "voice_conversion",
    "text_to_speech",
    "voice_library",
    "vocal_separation",
    "stem_separation",
    "audio_enhancer",
    "audio_converter",
    "audio_trimmer",
)

FORBIDDEN_SECRET_SUBSTRINGS = ("secret", "api_key", "password", "token", "private_key")


class ToolPolicySchema(BaseModel):
    availability: Literal["enabled", "disabled", "coming_soon"] = "enabled"
    enabled: bool = True
    maintenance: bool = False
    maintenance_message: str = Field(default="", max_length=400)
    available_from: Optional[datetime] = None
    credit_cost: int = Field(default=10, ge=0, le=10000)
    max_duration_seconds: int = Field(default=180, ge=10, le=3600)
    default_engine: str = Field(default="ace-step-local", max_length=80)
    allowed_roles: List[str] = Field(default_factory=lambda: ["user", "admin"])


class ControlPlaneConfigSchema(BaseModel):
    maintenance_mode: bool = False
    maintenance_message: str = Field(default="", max_length=400)
    max_upload_mb: int = Field(default=50, ge=1, le=500)
    max_concurrent_jobs: int = Field(default=2, ge=1, le=50)
    feature_flags: Dict[str, bool] = Field(default_factory=dict)
    tools: Dict[str, ToolPolicySchema] = Field(default_factory=dict)

    @field_validator("tools")
    @classmethod
    def validate_tool_keys(cls, value: Dict[str, ToolPolicySchema]) -> Dict[str, ToolPolicySchema]:
        unknown = [k for k in value.keys() if k not in KNOWN_TOOL_IDS]
        if unknown:
            raise ValueError(f"Unsupported tool identifiers: {', '.join(unknown)}")
        return value

    @field_validator("feature_flags")
    @classmethod
    def validate_no_secret_keys(cls, value: Dict[str, bool]) -> Dict[str, bool]:
        for k in value.keys():
            lk = k.lower()
            if any(bad in lk for bad in FORBIDDEN_SECRET_SUBSTRINGS):
                raise ValueError(f"Forbidden key name in runtime feature flags: {k}")
        return value


class ControlPlaneUpdateRequest(BaseModel):
    config: ControlPlaneConfigSchema
    reason: str = Field(..., min_length=3, max_length=300)


def default_control_plane_config() -> Dict[str, Any]:
    return {
        "maintenance_mode": False,
        "maintenance_message": "",
        "max_upload_mb": 50,
        "max_concurrent_jobs": 2,
        "feature_flags": {
            "studio_quick_search": True,
            "studio_projects": True,
            "studio_favorites": True,
            "studio_support_tickets": True,
            "public_pricing_enabled": False,
        },
        "tools": {
            "ai_music_generator": {"availability": "enabled", "enabled": True, "maintenance": False, "credit_cost": 10, "max_duration_seconds": 180, "default_engine": "ace-step-local", "allowed_roles": ["user", "admin"]},
            "lyrics_generator": {"availability": "coming_soon", "enabled": False, "maintenance": False, "credit_cost": 0, "max_duration_seconds": 180, "default_engine": "client-editor", "allowed_roles": ["user", "admin"]},
            "instrumental_generator": {"availability": "enabled", "enabled": True, "maintenance": False, "credit_cost": 10, "max_duration_seconds": 180, "default_engine": "ace-step-local", "allowed_roles": ["user", "admin"]},
            "song_extension": {"enabled": False, "maintenance": False, "credit_cost": 15, "max_duration_seconds": 240, "default_engine": "not_configured", "allowed_roles": ["user", "admin"]},
            "music_remix": {"enabled": False, "maintenance": False, "credit_cost": 15, "max_duration_seconds": 240, "default_engine": "not_configured", "allowed_roles": ["user", "admin"]},
            "music_cover_generator": {"availability": "coming_soon", "enabled": False, "maintenance": False, "credit_cost": 0, "max_duration_seconds": 180, "default_engine": "upload-attachment", "allowed_roles": ["user", "admin"]},
            "voice_cloning": {"enabled": False, "maintenance": False, "credit_cost": 25, "max_duration_seconds": 180, "default_engine": "not_configured", "allowed_roles": ["user", "admin"]},
            "voice_conversion": {"availability": "enabled", "enabled": True, "maintenance": False, "credit_cost": 15, "max_duration_seconds": 300, "default_engine": "rvc-v2", "allowed_roles": ["user", "admin"]},
            "text_to_speech": {"enabled": False, "maintenance": False, "credit_cost": 5, "max_duration_seconds": 120, "default_engine": "not_configured", "allowed_roles": ["user", "admin"]},
            "voice_library": {"enabled": True, "maintenance": False, "credit_cost": 0, "max_duration_seconds": 180, "default_engine": "rvc-v2", "allowed_roles": ["user", "admin"]},
            "vocal_separation": {"availability": "coming_soon", "enabled": False, "maintenance": False, "credit_cost": 5, "max_duration_seconds": 600, "default_engine": "demucs", "allowed_roles": ["user", "admin"]},
            "stem_separation": {"availability": "enabled", "enabled": True, "maintenance": False, "credit_cost": 8, "max_duration_seconds": 600, "default_engine": "demucs", "allowed_roles": ["user", "admin"]},
            "audio_enhancer": {"enabled": True, "maintenance": False, "credit_cost": 2, "max_duration_seconds": 600, "default_engine": "ffmpeg-dsp", "allowed_roles": ["user", "admin"]},
            "audio_converter": {"enabled": True, "maintenance": False, "credit_cost": 0, "max_duration_seconds": 600, "default_engine": "ffmpeg-dsp", "allowed_roles": ["user", "admin"]},
            "audio_trimmer": {"enabled": True, "maintenance": False, "credit_cost": 0, "max_duration_seconds": 600, "default_engine": "ffmpeg-dsp", "allowed_roles": ["user", "admin"]},
        },
    }


def _get_setting(db: Session, key: str) -> Optional[SystemSetting]:
    return db.scalar(select(SystemSetting).where(SystemSetting.key == key))


def _upsert_setting(db: Session, key: str, value_json: Dict[str, Any]) -> None:
    row = _get_setting(db, key)
    if row:
        row.value_json = value_json
        row.updated_at = datetime.now(timezone.utc)
    else:
        db.add(SystemSetting(key=key, value_json=value_json))


def get_control_plane_state(db: Session, *, include_history: bool = True) -> Dict[str, Any]:
    global _CP_CACHE_DATA, _CP_CACHE_EXPIRES_AT
    if not include_history:
        now_mono = time.monotonic()
        with _CP_CACHE_LOCK:
            if _CP_CACHE_DATA is not None and now_mono < _CP_CACHE_EXPIRES_AT:
                return copy.deepcopy(_CP_CACHE_DATA)

    current_row = _get_setting(db, CURRENT_CONFIG_KEY)
    history_row = _get_setting(db, HISTORY_CONFIG_KEY) if include_history else None
    if current_row and isinstance(current_row.value_json, dict) and "config" in current_row.value_json:
        version = int(current_row.value_json.get("version", 1))
        config = current_row.value_json["config"]
        updated_at = current_row.updated_at.isoformat() if current_row.updated_at else None
    else:
        version = 1
        config = default_control_plane_config()
        updated_at = None

    # Backfill the canonical availability field for configurations published
    # before the three-state availability control was introduced.
    defaults = default_control_plane_config()["tools"]
    tools = config.setdefault("tools", {})
    for tool_id in ("ai_music_generator", "lyrics_generator", "voice_conversion", "music_cover_generator", "vocal_separation"):
        if tool_id not in tools:
            tools[tool_id] = copy.deepcopy(defaults[tool_id])
        elif "availability" not in tools[tool_id]:
            tools[tool_id]["availability"] = defaults[tool_id]["availability"]
            tools[tool_id]["enabled"] = defaults[tool_id]["enabled"]

    history: List[Dict[str, Any]] = []
    if history_row and isinstance(history_row.value_json, dict):
        history = list(history_row.value_json.get("versions", []))

    result = {
        "version": version,
        "updated_at": updated_at,
        "config": config,
        "history": history,
    }
    if not include_history:
        with _CP_CACHE_LOCK:
            _CP_CACHE_DATA = copy.deepcopy(result)
            _CP_CACHE_EXPIRES_AT = time.monotonic() + _CP_CACHE_TTL_SECONDS
    return result


def effective_tool_availability(tool_cfg: Dict[str, Any], now: Optional[datetime] = None) -> str:
    """Return the runtime availability, honoring an optional scheduled launch time."""
    availability = str(tool_cfg.get("availability") or ("enabled" if tool_cfg.get("enabled", True) else "disabled"))
    available_from = tool_cfg.get("available_from")
    if availability != "enabled" or not available_from:
        return availability
    try:
        scheduled_at = datetime.fromisoformat(str(available_from).replace("Z", "+00:00"))
    except ValueError:
        return availability
    if scheduled_at.tzinfo is None:
        scheduled_at = scheduled_at.replace(tzinfo=timezone.utc)
    current = now or datetime.now(timezone.utc)
    if current.tzinfo is None:
        current = current.replace(tzinfo=timezone.utc)
    return "coming_soon" if current < scheduled_at else "enabled"


def update_control_plane_config(
    db: Session,
    admin: User,
    req: ControlPlaneUpdateRequest,
) -> Dict[str, Any]:
    state = get_control_plane_state(db)
    before_config = copy.deepcopy(state["config"])
    new_version = int(state["version"]) + 1
    new_config = req.config.model_dump(mode="json")
    now_iso = datetime.now(timezone.utc).isoformat()

    history: List[Dict[str, Any]] = list(state["history"])
    if not history:
        history.append({
            "version": state["version"],
            "changed_by": "system",
            "reason": "Initial default baseline",
            "created_at": state["updated_at"] or now_iso,
            "config": before_config,
        })
    history.append({
        "version": new_version,
        "changed_by": admin.email,
        "reason": req.reason.strip(),
        "created_at": now_iso,
        "config": new_config,
    })
    history = history[-30:]

    _upsert_setting(db, CURRENT_CONFIG_KEY, {"version": new_version, "config": new_config})
    _upsert_setting(db, HISTORY_CONFIG_KEY, {"versions": history})

    db.add(
        AuditLog(
            actor_user_id=admin.id,
            action="admin.control_plane.updated",
            target_type="system_setting",
            target_id=CURRENT_CONFIG_KEY,
            details_json={
                "version": new_version,
                "reason": req.reason.strip(),
                "before_maintenance_mode": before_config.get("maintenance_mode"),
                "after_maintenance_mode": new_config.get("maintenance_mode"),
            },
        )
    )
    db.commit()
    invalidate_control_plane_cache()
    return get_control_plane_state(db)


def rollback_control_plane_config(
    db: Session,
    admin: User,
    target_version: int,
    reason: str = "Admin rollback to previous version",
) -> Dict[str, Any]:
    state = get_control_plane_state(db)
    history: List[Dict[str, Any]] = list(state["history"])
    match = next((h for h in history if int(h.get("version", -1)) == target_version), None)
    if not match or "config" not in match:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Control plane configuration version {target_version} not found.",
        )

    validated = ControlPlaneConfigSchema.model_validate(match["config"])
    req = ControlPlaneUpdateRequest(
        config=validated,
        reason=f"Rollback to v{target_version}: {reason}",
    )
    return update_control_plane_config(db, admin, req)


def enforce_studio_tool_policy(db: Session, tool_id: str) -> Dict[str, Any]:
    """Server-side policy enforcement for Studio tools (never rely on frontend hiding)."""
    state = get_control_plane_state(db, include_history=False)
    cfg = state["config"]
    if cfg.get("maintenance_mode"):
        msg = cfg.get("maintenance_message") or "MusicKH AI Studio is currently in scheduled maintenance."
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=msg)

    tool_cfg = (cfg.get("tools") or {}).get(tool_id)
    if tool_cfg is None:
        return {"enabled": True, "maintenance": False, "credit_cost": 10}
    availability = effective_tool_availability(tool_cfg)
    if availability == "coming_soon":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This Studio tool is coming soon and is not available yet.",
            headers={"X-Studio-Availability": "coming_soon"},
        )
    if availability == "disabled" or (availability is None and not tool_cfg.get("enabled", True)):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This Studio tool is currently disabled by an administrator.",
            headers={"X-Studio-Availability": "disabled"},
        )
    if tool_cfg.get("maintenance"):
        message = str(tool_cfg.get("maintenance_message") or "").strip()
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=message or f"Studio tool '{tool_id}' is temporarily under maintenance.",
        )
    if not tool_cfg.get("enabled", True):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Studio tool '{tool_id}' is currently disabled by administrator policy.",
        )
    return tool_cfg
