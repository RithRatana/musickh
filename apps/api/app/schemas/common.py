"""Pydantic v2 request and response schemas for KH MUSIC AI VOICE API."""

from __future__ import annotations

from typing import Any, Dict, List, Optional
from uuid import UUID
from typing import Annotated
from pydantic import BaseModel, Field, field_validator


class RegisterRequest(BaseModel):
    email: Annotated[str, Field(min_length=5, max_length=255, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")]
    password: str = Field(min_length=8, max_length=128)
    display_name: str = Field(min_length=2, max_length=120)
    preferred_language: str = Field(default="en", pattern="^(en|km)$")

    @field_validator("email", mode="before")
    @classmethod
    def _strip_email(cls, value: Any) -> Any:
        return value.strip() if isinstance(value, str) else value

    @field_validator("display_name", mode="before")
    @classmethod
    def _strip_display_name(cls, value: Any) -> Any:
        return value.strip() if isinstance(value, str) else value


class LoginRequest(BaseModel):
    email: Annotated[str, Field(min_length=5, max_length=255, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")]
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email", mode="before")
    @classmethod
    def _strip_email(cls, value: Any) -> Any:
        return value.strip() if isinstance(value, str) else value


class ForgotPasswordRequest(BaseModel):
    email: Annotated[str, Field(min_length=5, max_length=255, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")]


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=16, max_length=256)
    new_password: str = Field(min_length=8, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)


class ProfileUpdateRequest(BaseModel):
    email: Optional[str] = Field(default=None, min_length=5, max_length=255, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    display_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    bio: Optional[str] = Field(default=None, max_length=1000)
    preferred_language: Optional[str] = Field(default=None, pattern="^(en|km)$")
    preferred_theme: Optional[str] = Field(default=None, pattern="^(dark|light)$")


class ProjectCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    description: Optional[str] = Field(default=None, max_length=2000)


class ProjectUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=160)
    description: Optional[str] = Field(default=None, max_length=2000)
    cover_file_id: Optional[UUID] = None


class MusicGenerateRequest(BaseModel):
    prompt: str = Field(min_length=3, max_length=2000)
    negative_prompt: Optional[str] = Field(default=None, max_length=1000)
    duration_seconds: int = Field(default=30, ge=10, le=300)
    project_id: Optional[UUID] = None
    title: Optional[str] = Field(default=None, max_length=200)
    genre: Optional[str] = Field(default="Khmer Fusion", max_length=80)
    bpm: Optional[int] = Field(default=110, ge=40, le=220)
    guidance_scale: float = Field(default=7.5, ge=1.0, le=20.0)
    seed: Optional[int] = None
    idempotency_key: Optional[str] = Field(default=None, max_length=128)
    music_engine: Optional[str] = Field(default=None, max_length=64)
    instrumental: bool = False
    copyright_consent_confirmed: bool = False


class RVCConvertRequest(BaseModel):
    source_file_id: UUID
    voice_model_id: Optional[UUID] = None
    reference_file_id: Optional[UUID] = None
    full_song_remix: bool = True
    consent_confirmed: bool = False
    original_audio_rights_confirmed: bool = False
    commercial_use_requested: bool = False
    project_id: Optional[UUID] = None
    pitch_shift: int = Field(default=0, ge=-24, le=24)
    index_rate: float = Field(default=0.75, ge=0.0, le=1.0)
    protect_ratio: float = Field(default=0.33, ge=0.0, le=0.5)
    f0_method: str = Field(default="rmvpe", pattern="^(rmvpe|crepe|pm|harvest)$")
    idempotency_key: Optional[str] = Field(default=None, max_length=128)


class RetryRVCBody(BaseModel):
    """Fresh explicit consent required when retrying a voice conversion or music job."""

    consent_confirmed: bool = False
    original_audio_rights_confirmed: bool = False
    copyright_consent_confirmed: bool = False


class SeparationRequest(BaseModel):
    source_file_id: UUID
    project_id: Optional[UUID] = None
    engine_name: str = Field(default="demucs_htdemucs", pattern="^(demucs_htdemucs|uvr_mdx)$")
    stems_mode: str = Field(default="2stems", pattern="^(2stems|4stems)$")
    idempotency_key: Optional[str] = Field(default=None, max_length=128)


class BatchItem(BaseModel):
    job_type: str = Field(pattern="^(music|rvc|separation)$")
    params: Dict[str, Any]


class BatchSubmitRequest(BaseModel):
    items: List[BatchItem] = Field(min_length=1, max_length=20)
    project_id: Optional[UUID] = None


class SongUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    genre: Optional[str] = Field(default=None, max_length=80)
    project_id: Optional[UUID] = None
    cover_file_id: Optional[UUID] = None
    is_favorite: Optional[bool] = None


class AdminUserUpdateRequest(BaseModel):
    role: Optional[str] = Field(default=None, pattern="^(user|admin)$")
    is_active: Optional[bool] = None
    credit_delta: Optional[int] = Field(default=None, ge=-100000, le=100000)
    reason: Optional[str] = Field(default="Admin adjustment", max_length=255)


class SystemSettingUpdateRequest(BaseModel):
    value_json: Dict[str, Any]
    description: Optional[str] = None


class AdminCreateUserRequest(BaseModel):
    email: Annotated[str, Field(min_length=5, max_length=255, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")]
    password: str = Field(min_length=8, max_length=128)
    display_name: str = Field(min_length=2, max_length=120)
    role: str = Field(default="user", pattern="^(user|admin)$")
    initial_credits: int = Field(default=500, ge=0, le=1000000)


class AdminCreateVoiceModelRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    slug: str = Field(min_length=2, max_length=120)
    description: Optional[str] = Field(default=None, max_length=1000)
    language: str = Field(default="km/en", max_length=32)
    license_type: str = Field(default="authorized_original", max_length=64)
    model_path: str = Field(min_length=3, max_length=512)
    index_path: Optional[str] = Field(default=None, max_length=512)
