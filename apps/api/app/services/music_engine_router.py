"""Music Generation Engine Registry Seed, Capability Router, and Hard USD 10 Budget Guard."""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from typing import Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.all_models import SystemSetting
from app.models.music_engine_models import AiProviderUsageLedger, MusicEngine, MusicEngineSecret

GLOBAL_EXTERNAL_TESTING_BUDGET_USD = 10.00

INITIAL_MUSIC_ENGINES = [
    {
        "slug": "ace-step-local",
        "name": "AI MusicKH",
        "engine_kind": "ace_step_local",
        "api_base_url": "http://localhost:8100",
        "docs_url": "https://github.com/ace-step/ACE-Step",
        "auth_method": "worker_secret",
        "default_model_id": "ace-step-1.5",
        "status": "available",
        "enabled": True,
        "is_primary": True,
        "user_selectable": True,
        "supports_vocals": True,
        "supports_male_vocal": True,
        "supports_female_vocal": True,
        "supports_instrumental": True,
        "supports_lyrics": True,
        "supported_languages_json": ["km", "en", "zh", "ja", "ko", "th", "vi"],
        "khmer_singing_status": "untested",
        "max_duration_seconds": 240,
        "audio_formats_json": ["wav", "mp3"],
        "allowed_plans_json": ["free", "pro", "premium", "studio"],
        "credits_per_generation": 10,
        "estimated_cost_usd": 0.0,
        "rate_limit_per_minute": 30,
        "concurrency_limit": 2,
        "monthly_budget_usd": 0.0,
    },
    {
        "slug": "google-lyria",
        "name": "Google Lyria 3.5",
        "engine_kind": "google_lyria",
        "api_base_url": "https://generativelanguage.googleapis.com/v1beta",
        "docs_url": "https://ai.google.dev/gemini-api/docs/music-generation",
        "auth_method": "api_key",
        "default_model_id": "lyria-3.5",
        "status": "not_configured",
        "enabled": False,
        "is_primary": False,
        "user_selectable": True,
        "supports_vocals": True,
        "supports_male_vocal": True,
        "supports_female_vocal": True,
        "supports_instrumental": True,
        "supports_lyrics": True,
        "supported_languages_json": ["en", "km", "es", "fr", "ja", "ko"],
        "khmer_singing_status": "untested",
        "max_duration_seconds": 180,
        "audio_formats_json": ["mp3"],
        "allowed_plans_json": ["pro", "premium", "studio"],
        "credits_per_generation": 15,
        "estimated_cost_usd": 0.08,
        "rate_limit_per_minute": 20,
        "concurrency_limit": 2,
        "monthly_budget_usd": 3.50,
    },
    {
        "slug": "eleven-music",
        "name": "Eleven Music (ElevenLabs)",
        "engine_kind": "eleven_music",
        "api_base_url": "https://api.elevenlabs.io/v1/music",
        "docs_url": "https://elevenlabs.io/docs/api-reference/music",
        "auth_method": "xi_api_key",
        "default_model_id": "music_v1",
        "status": "not_configured",
        "enabled": False,
        "is_primary": False,
        "user_selectable": True,
        "supports_vocals": True,
        "supports_male_vocal": True,
        "supports_female_vocal": True,
        "supports_instrumental": True,
        "supports_lyrics": True,
        "supported_languages_json": ["en", "es", "de", "ja", "fr"],
        "khmer_singing_status": "untested",
        "max_duration_seconds": 240,
        "audio_formats_json": ["mp3", "wav"],
        "allowed_plans_json": ["pro", "premium", "studio"],
        "credits_per_generation": 20,
        "estimated_cost_usd": 0.15,
        "rate_limit_per_minute": 15,
        "concurrency_limit": 2,
        "monthly_budget_usd": 5.50,
    },
    {
        "slug": "stability-audio",
        "name": "Stability AI Stable Audio 2",
        "engine_kind": "stability_audio",
        "api_base_url": "https://api.stability.ai/v2beta/audio/stable-audio-2/text-to-audio",
        "docs_url": "https://platform.stability.ai/docs/api-reference",
        "auth_method": "bearer_token",
        "default_model_id": "stable-audio-2.5",
        "status": "not_configured",
        "enabled": False,
        "is_primary": False,
        "user_selectable": True,
        "supports_vocals": False,
        "supports_male_vocal": False,
        "supports_female_vocal": False,
        "supports_instrumental": True,
        "supports_lyrics": False,
        "supported_languages_json": ["instrumental"],
        "khmer_singing_status": "unsupported",
        "max_duration_seconds": 180,
        "audio_formats_json": ["mp3", "wav"],
        "allowed_plans_json": ["pro", "premium", "studio"],
        "credits_per_generation": 15,
        "estimated_cost_usd": 0.20,
        "rate_limit_per_minute": 15,
        "concurrency_limit": 2,
        "monthly_budget_usd": 1.00,
    },
    {
        "slug": "minimax-music",
        "name": "MiniMax Music",
        "engine_kind": "minimax_music",
        "api_base_url": "https://api.minimax.io/v1/music_generation",
        "docs_url": "https://www.minimax.io/platform/document/music_generation",
        "auth_method": "bearer_token",
        "default_model_id": "music-2.0",
        "status": "not_configured",
        "enabled": False,
        "is_primary": False,
        "user_selectable": True,
        "supports_vocals": True,
        "supports_male_vocal": True,
        "supports_female_vocal": True,
        "supports_instrumental": True,
        "supports_lyrics": True,
        "supported_languages_json": ["en", "zh", "ja", "ko", "km"],
        "khmer_singing_status": "untested",
        "max_duration_seconds": 240,
        "audio_formats_json": ["mp3"],
        "allowed_plans_json": ["pro", "premium", "studio"],
        "credits_per_generation": 15,
        "estimated_cost_usd": 0.05,
        "rate_limit_per_minute": 20,
        "concurrency_limit": 2,
        "monthly_budget_usd": 5.00,
    },
    {
        "slug": "mureka-music",
        "name": "Mureka AI",
        "engine_kind": "mureka_music",
        "api_base_url": "https://api.mureka.ai/v1/song/generate",
        "docs_url": "https://platform.mureka.ai/docs",
        "auth_method": "bearer_token",
        "default_model_id": "mureka-o1",
        "status": "not_configured",
        "enabled": False,
        "is_primary": False,
        "user_selectable": True,
        "supports_vocals": True,
        "supports_male_vocal": True,
        "supports_female_vocal": True,
        "supports_instrumental": True,
        "supports_lyrics": True,
        "supported_languages_json": ["en", "zh", "ja", "ko", "km"],
        "khmer_singing_status": "untested",
        "max_duration_seconds": 240,
        "audio_formats_json": ["mp3"],
        "allowed_plans_json": ["pro", "premium", "studio"],
        "credits_per_generation": 15,
        "estimated_cost_usd": 0.06,
        "rate_limit_per_minute": 20,
        "concurrency_limit": 2,
        "monthly_budget_usd": 5.00,
    },
    {
        "slug": "suno-api",
        "name": "Suno API (Kie.ai Gateway)",
        "engine_kind": "suno_gateway",
        "api_base_url": "https://api.kie.ai/api/v1/generate",
        "docs_url": "https://docs.kie.ai/suno-api/generate-music",
        "auth_method": "bearer_token",
        "default_model_id": "V4_5",
        "status": "not_configured",
        "enabled": False,
        "is_primary": False,
        "user_selectable": True,
        "supports_vocals": True,
        "supports_male_vocal": True,
        "supports_female_vocal": True,
        "supports_instrumental": True,
        "supports_lyrics": True,
        "supported_languages_json": ["en", "km", "th", "vi", "zh", "ja", "ko"],
        "khmer_singing_status": "untested",
        "max_duration_seconds": 240,
        "audio_formats_json": ["mp3"],
        "allowed_plans_json": ["pro", "premium", "studio"],
        "credits_per_generation": 15,
        "estimated_cost_usd": 0.06,
        "rate_limit_per_minute": 20,
        "concurrency_limit": 2,
        "monthly_budget_usd": 5.00,
    },
    {
        "slug": "fal-music",
        "name": "fal.ai Music",
        "engine_kind": "fal_music",
        "api_base_url": "https://queue.fal.run/fal-ai/minimax-music",
        "docs_url": "https://fal.ai/models/fal-ai/minimax-music/api",
        "auth_method": "api_key",
        "default_model_id": "fal-ai/minimax-music",
        "status": "not_configured",
        "enabled": False,
        "is_primary": False,
        "user_selectable": True,
        "supports_vocals": True,
        "supports_male_vocal": True,
        "supports_female_vocal": True,
        "supports_instrumental": True,
        "supports_lyrics": True,
        "supported_languages_json": ["en", "zh", "ja", "ko", "km"],
        "khmer_singing_status": "untested",
        "max_duration_seconds": 240,
        "audio_formats_json": ["mp3", "wav"],
        "allowed_plans_json": ["pro", "premium", "studio"],
        "credits_per_generation": 15,
        "estimated_cost_usd": 0.05,
        "rate_limit_per_minute": 30,
        "concurrency_limit": 3,
        "monthly_budget_usd": 5.00,
    },
    {
        "slug": "replicate-music",
        "name": "Replicate Music",
        "engine_kind": "replicate_music",
        "api_base_url": "https://api.replicate.com/v1/predictions",
        "docs_url": "https://replicate.com/collections/music-generation",
        "auth_method": "bearer_token",
        "default_model_id": "minimax/music-1.5",
        "status": "not_configured",
        "enabled": False,
        "is_primary": False,
        "user_selectable": True,
        "supports_vocals": True,
        "supports_male_vocal": True,
        "supports_female_vocal": True,
        "supports_instrumental": True,
        "supports_lyrics": True,
        "supported_languages_json": ["en", "zh", "ja", "ko", "km"],
        "khmer_singing_status": "untested",
        "max_duration_seconds": 240,
        "audio_formats_json": ["mp3", "wav"],
        "allowed_plans_json": ["pro", "premium", "studio"],
        "credits_per_generation": 15,
        "estimated_cost_usd": 0.05,
        "rate_limit_per_minute": 30,
        "concurrency_limit": 3,
        "monthly_budget_usd": 5.00,
    },
    {
        "slug": "aimlapi-music",
        "name": "AI/ML API Music",
        "engine_kind": "aimlapi_music",
        "api_base_url": "https://api.aimlapi.com/v2/generate/audio",
        "docs_url": "https://docs.aimlapi.com/api-references/music-models",
        "auth_method": "bearer_token",
        "default_model_id": "suno-v4",
        "status": "not_configured",
        "enabled": False,
        "is_primary": False,
        "user_selectable": True,
        "supports_vocals": True,
        "supports_male_vocal": True,
        "supports_female_vocal": True,
        "supports_instrumental": True,
        "supports_lyrics": True,
        "supported_languages_json": ["en", "km", "th", "zh", "ja", "ko"],
        "khmer_singing_status": "untested",
        "max_duration_seconds": 240,
        "audio_formats_json": ["mp3"],
        "allowed_plans_json": ["pro", "premium", "studio"],
        "credits_per_generation": 15,
        "estimated_cost_usd": 0.08,
        "rate_limit_per_minute": 20,
        "concurrency_limit": 2,
        "monthly_budget_usd": 5.00,
    },
]


def ensure_music_engines_seeded(db: Session) -> int:
    created = 0
    settings = get_settings()
    deleted_row = db.scalar(select(SystemSetting).where(SystemSetting.key == "deleted_music_engine_slugs"))
    deleted_slugs = set((deleted_row.value_json or {}).get("slugs", [])) if deleted_row else set()
    for item in INITIAL_MUSIC_ENGINES:
        if item["slug"] in deleted_slugs:
            continue
        existing = db.scalar(select(MusicEngine).where(MusicEngine.slug == item["slug"]))
        if existing is None:
            data = dict(item)
            if data["slug"] == "ace-step-local":
                data["api_base_url"] = settings.effective_gpu_worker_url
            db.add(MusicEngine(**data))
            created += 1
    if created:
        db.commit()
    return created


class EngineRoutingError(Exception):
    def __init__(self, code: str, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code


class BudgetExceededError(EngineRoutingError):
    def __init__(self, message: str) -> None:
        super().__init__("BUDGET_EXCEEDED", message, status_code=402)


@dataclass
class EngineSelectionResult:
    engine: MusicEngine
    reason: str
    khmer_verified: bool


def _engine_matches_requirements(
    engine: MusicEngine,
    *,
    instrumental: bool,
    language: str,
    vocal_gender: Optional[str],
    duration_seconds: int,
    user_plan: str,
    has_secret: bool = True,
) -> Optional[str]:
    if not engine.enabled:
        return f"Engine '{engine.slug}' is disabled by administrator."
    if not engine.user_selectable:
        return f"Engine '{engine.slug}' is restricted from Studio user access."
    if engine.engine_kind != "ace_step_local":
        if not has_secret:
            return f"Engine '{engine.slug}' does not have configured API credentials."
        if engine.status not in ("connection_tested", "available"):
            return f"Engine '{engine.slug}' has not been tested and approved for Studio use (status: {engine.status})."
    elif engine.status in ("not_configured", "disabled", "unavailable", "error"):
        return f"Engine '{engine.slug}' is currently {engine.status}."
    if engine.allowed_plans_json and user_plan.lower() not in [p.lower() for p in engine.allowed_plans_json]:
        return f"Engine '{engine.slug}' is not available on plan '{user_plan}'."
    if duration_seconds > engine.max_duration_seconds:
        return f"Requested duration ({duration_seconds}s) exceeds '{engine.slug}' max ({engine.max_duration_seconds}s)."
    if instrumental:
        if not engine.supports_instrumental:
            return f"Engine '{engine.slug}' does not support instrumental generation."
    else:
        if not engine.supports_vocals:
            return f"Engine '{engine.slug}' is instrumental-only and cannot generate vocals."
        if vocal_gender == "male" and not engine.supports_male_vocal:
            return f"Engine '{engine.slug}' does not support male vocals."
        if vocal_gender == "female" and not engine.supports_female_vocal:
            return f"Engine '{engine.slug}' does not support female vocals."
        if language.lower() == "km" and engine.khmer_singing_status == "unsupported":
            return f"Engine '{engine.slug}' does not support Khmer singing."
    return None


def select_music_engine(
    db: Session,
    *,
    requested_slug: Optional[str] = None,
    instrumental: bool = False,
    language: str = "km",
    vocal_gender: Optional[str] = None,
    duration_seconds: int = 60,
    user_plan: str = "free",
    require_verified_khmer: bool = False,
) -> EngineSelectionResult:
    ensure_music_engines_seeded(db)

    secret_engine_ids = {s.engine_id for s in db.scalars(select(MusicEngineSecret)).all()}

    if requested_slug and requested_slug != "auto":
        engine = db.scalar(select(MusicEngine).where(MusicEngine.slug == requested_slug))
        if not engine:
            raise EngineRoutingError("ENGINE_NOT_FOUND", f"Music engine '{requested_slug}' not found.", 404)
        err = _engine_matches_requirements(
            engine,
            instrumental=instrumental,
            language=language,
            vocal_gender=vocal_gender,
            duration_seconds=duration_seconds,
            user_plan=user_plan,
            has_secret=engine.id in secret_engine_ids,
        )
        if err:
            code_status = 403 if (not engine.enabled or not engine.user_selectable) else 400
            raise EngineRoutingError("ENGINE_FORBIDDEN_OR_INCOMPATIBLE", err, code_status)
        if not instrumental and language.lower() == "km" and require_verified_khmer and engine.khmer_singing_status != "verified":
            raise EngineRoutingError(
                "KHMER_NOT_VERIFIED",
                f"Engine '{engine.slug}' has not passed the Khmer Singing Benchmark yet (status: {engine.khmer_singing_status}).",
                503,
            )
        return EngineSelectionResult(
            engine=engine,
            reason=f"Manual selection: {engine.name}",
            khmer_verified=engine.khmer_singing_status == "verified",
        )

    # Auto-select: filter eligible engines and rank cleanly
    all_engines = db.scalars(select(MusicEngine)).all()
    eligible: list[MusicEngine] = []
    for eng in all_engines:
        if not eng.user_selectable:
            continue
        if _engine_matches_requirements(
            eng,
            instrumental=instrumental,
            language=language,
            vocal_gender=vocal_gender,
            duration_seconds=duration_seconds,
            user_plan=user_plan,
            has_secret=eng.id in secret_engine_ids,
        ) is None:
            eligible.append(eng)

    if not instrumental and language.lower() == "km" and require_verified_khmer:
        eligible = [e for e in eligible if e.khmer_singing_status == "verified"]

    if not eligible:
        if not instrumental and language.lower() == "km" and require_verified_khmer:
            raise EngineRoutingError(
                "NO_VERIFIED_KHMER_ENGINE",
                "No verified Khmer-singing music engine is currently available.",
                503,
            )
        raise EngineRoutingError(
            "NO_COMPATIBLE_ENGINE",
            "No enabled music engine matches the requested task capabilities.",
            503,
        )

    def _rank(e: MusicEngine) -> tuple[int, int, int, float]:
        khmer_rank = 0 if (not instrumental and language.lower() == "km" and e.khmer_singing_status == "verified") else 1
        primary_rank = 0 if e.is_primary else 1
        avail_rank = 0 if e.status == "available" else 1
        return (khmer_rank, primary_rank, avail_rank, e.estimated_cost_usd)

    eligible.sort(key=_rank)
    chosen = eligible[0]
    return EngineSelectionResult(
        engine=chosen,
        reason=f"Auto-selected {chosen.name} (cost=${chosen.estimated_cost_usd:.2f}, khmer={chosen.khmer_singing_status})",
        khmer_verified=chosen.khmer_singing_status == "verified",
    )


def get_global_external_spend_usd(db: Session) -> float:
    total = db.scalar(
        select(func.coalesce(func.sum(AiProviderUsageLedger.reserved_usd), 0.0)).where(
            AiProviderUsageLedger.domain == "music",
            AiProviderUsageLedger.status.in_(("reserved", "settled")),
        )
    )
    return float(total or 0.0)


def reserve_music_budget(
    db: Session,
    *,
    engine: MusicEngine,
    user_id: Optional[uuid.UUID],
    idempotency_key: str,
    job_id: Optional[str] = None,
) -> AiProviderUsageLedger:
    existing = db.scalar(
        select(AiProviderUsageLedger).where(AiProviderUsageLedger.idempotency_key == idempotency_key)
    )
    if existing:
        return existing

    est_usd = 0.0 if engine.engine_kind == "ace_step_local" else float(engine.estimated_cost_usd)

    if est_usd > 0.0:
        global_spent = get_global_external_spend_usd(db)
        if global_spent + est_usd > GLOBAL_EXTERNAL_TESTING_BUDGET_USD + 1e-9:
            raise BudgetExceededError(
                f"Global external testing budget cap (${GLOBAL_EXTERNAL_TESTING_BUDGET_USD:.2f}) exhausted "
                f"(used=${global_spent:.2f}, requested=${est_usd:.2f}). Owner approval required to increase."
            )
        if engine.monthly_budget_usd > 0 and (engine.spent_usd + est_usd > engine.monthly_budget_usd + 1e-9):
            raise BudgetExceededError(
                f"Provider '{engine.slug}' budget cap (${engine.monthly_budget_usd:.2f}) reached."
            )
        engine.spent_usd = round(engine.spent_usd + est_usd, 4)

    entry = AiProviderUsageLedger(
        domain="music",
        provider_slug=engine.slug,
        user_id=user_id,
        job_id=job_id,
        idempotency_key=idempotency_key,
        reserved_usd=est_usd,
        actual_usd=0.0,
        credits_charged=engine.credits_per_generation,
        status="reserved",
    )
    db.add(entry)
    db.flush()
    return entry
