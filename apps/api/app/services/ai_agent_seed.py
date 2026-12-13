"""Idempotent registry seeding for MusicKH AI Agent Management (Stage B).

Seeds the 6 extensible provider adapters, initial model metadata, and all 29
official AI agents across 4 categories.

Honesty guarantee:
- Every provider starts `enabled=False`, `status="configured"` (no fake active providers).
- Every agent starts `status="configured"`, `health_status="unknown"` until a real
  verified provider & compatible model are configured in Stage C/D.
- Zero hardcoded API keys or secrets.
"""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.ai_agent_models import AiAgent, AiModel, AiProvider
from app.models.all_models import SystemSetting

INITIAL_PROVIDERS = [
    {
        "slug": "openai",
        "name": "OpenAI",
        "provider_kind": "openai",
        "api_base_url": "https://api.openai.com/v1",
        "default_model_id": "gpt-4.1",
        "request_limit_per_minute": 60,
        "monthly_budget_usd": 50.0,
    },
    {
        "slug": "anthropic",
        "name": "Anthropic Claude",
        "provider_kind": "anthropic",
        "api_base_url": "https://api.anthropic.com/v1",
        "default_model_id": "claude-sonnet-4-20250514",
        "request_limit_per_minute": 60,
        "monthly_budget_usd": 50.0,
    },
    {
        "slug": "google-gemini",
        "name": "Google Gemini",
        "provider_kind": "google_gemini",
        "api_base_url": "https://generativelanguage.googleapis.com/v1beta",
        "default_model_id": "gemini-2.5-flash",
        "request_limit_per_minute": 60,
        "monthly_budget_usd": 50.0,
    },
    {
        "slug": "groq",
        "name": "Groq",
        "provider_kind": "groq",
        "api_base_url": "https://api.groq.com/openai/v1",
        "default_model_id": "llama-3.3-70b-versatile",
        "request_limit_per_minute": 60,
        "monthly_budget_usd": 25.0,
    },
    {
        "slug": "deepseek",
        "name": "DeepSeek",
        "provider_kind": "deepseek",
        "api_base_url": "https://api.deepseek.com/v1",
        "default_model_id": "deepseek-chat",
        "request_limit_per_minute": 60,
        "monthly_budget_usd": 25.0,
    },
    {
        "slug": "openrouter",
        "name": "OpenRouter",
        "provider_kind": "openrouter",
        "api_base_url": "https://openrouter.ai/api/v1",
        "default_model_id": "google/gemini-2.5-flash",
        "request_limit_per_minute": 60,
        "monthly_budget_usd": 25.0,
    },
    {
        "slug": "local-llm",
        "name": "Local LLM (OpenAI-Compatible)",
        "provider_kind": "local_llm",
        "api_base_url": "http://localhost:11434/v1",
        "default_model_id": "llama3.2",
        "request_limit_per_minute": 120,
        "monthly_budget_usd": 0.0,
    },
    {
        "slug": "custom-compatible",
        "name": "Custom Compatible API",
        "provider_kind": "custom",
        "api_base_url": None,
        "default_model_id": None,
        "request_limit_per_minute": 60,
        "monthly_budget_usd": 25.0,
    },
]

INITIAL_MODELS = [
    ("openai", "gpt-4.1", "GPT-4.1", "chat", ["text_generation", "tool_calling", "json_mode", "reasoning", "multilingual"], 1000000, ["text", "image"], ["text", "json"], {"input_per_1m_usd": 2.0, "output_per_1m_usd": 8.0}),
    ("openai", "gpt-4.1-mini", "GPT-4.1 Mini", "chat", ["text_generation", "tool_calling", "json_mode", "multilingual"], 1000000, ["text", "image"], ["text", "json"], {"input_per_1m_usd": 0.4, "output_per_1m_usd": 1.6}),
    ("anthropic", "claude-sonnet-4-20250514", "Claude Sonnet 4", "reasoning", ["text_generation", "tool_calling", "json_mode", "reasoning", "code_analysis", "multilingual"], 200000, ["text", "image"], ["text", "json"], {"input_per_1m_usd": 3.0, "output_per_1m_usd": 15.0}),
    ("google-gemini", "gemini-2.5-flash", "Gemini 2.5 Flash", "multimodal", ["text_generation", "tool_calling", "json_mode", "multilingual", "khmer_language", "audio_analysis"], 1000000, ["text", "image", "audio"], ["text", "json"], {"input_per_1m_usd": 0.15, "output_per_1m_usd": 0.6}),
    ("google-gemini", "gemini-2.5-pro", "Gemini 2.5 Pro", "reasoning", ["text_generation", "tool_calling", "json_mode", "reasoning", "code_analysis", "multilingual", "khmer_language", "audio_analysis"], 1000000, ["text", "image", "audio"], ["text", "json"], {"input_per_1m_usd": 1.25, "output_per_1m_usd": 10.0}),
    ("groq", "llama-3.3-70b-versatile", "Llama 3.3 70B (Groq)", "chat", ["text_generation", "tool_calling", "json_mode", "multilingual"], 128000, ["text"], ["text", "json"], {"input_per_1m_usd": 0.59, "output_per_1m_usd": 0.79}),
    ("local-llm", "llama3.2", "Local Llama 3.2", "chat", ["text_generation", "json_mode"], 32768, ["text"], ["text", "json"], {"input_per_1m_usd": 0.0, "output_per_1m_usd": 0.0}),
]

# All 29 official agents across the 4 categories
INITIAL_AGENTS = [
    # Music & Creative Agents (10)
    ("music-director", "Music Director Agent", "music_creative", "Coordinates full song creation direction, mood, pacing, and specialist delegation.", ["text_generation", "reasoning"]),
    ("songwriting-agent", "Songwriting Agent", "music_creative", "Structures verses, choruses, bridges, and song themes for original compositions.", ["text_generation"]),
    ("khmer-lyrics-agent", "Khmer Lyrics Agent", "music_creative", "Writes natural, poetic Khmer lyrics respecting traditional and modern meter.", ["text_generation", "khmer_language"]),
    ("english-lyrics-agent", "English Lyrics Agent", "music_creative", "Crafts contemporary English song lyrics aligned with genre and vocal phrasing.", ["text_generation"]),
    ("multilingual-lyrics-agent", "Multilingual Lyrics Agent", "music_creative", "Produces bilingual Khmer-English and multilingual lyrical compositions.", ["text_generation", "multilingual"]),
    ("melody-planning-agent", "Melody Planning Agent", "music_creative", "Designs melodic contour, key signature, BPM, and hook structure guidance.", ["text_generation", "reasoning"]),
    ("music-arrangement-agent", "Music Arrangement Agent", "music_creative", "Plans instrumentation, transitions, and dynamic arrangement across song sections.", ["text_generation"]),
    ("genre-specialist-agent", "Genre Specialist Agent", "music_creative", "Tailors production prompts for Khmer Pop, Romvong, Ballad, Lo-Fi, EDM, and Hip-Hop.", ["text_generation"]),
    ("music-production-assistant", "Music Production Assistant", "music_creative", "Prepares structured ACE-Step 1.5 generation briefs and production checklists.", ["text_generation", "tool_calling"]),
    ("song-quality-review-agent", "Song Quality Review Agent", "music_creative", "Reviews lyrical coherence, prompt alignment, and release readiness before publishing.", ["text_generation", "reasoning"]),
    # Audio & Voice Agents (6)
    ("voice-conversion-agent", "Voice Conversion Agent", "audio_voice", "Guides authorized RVC song voice conversion settings, pitch shift, and vocal blend.", ["text_generation", "tool_calling"]),
    ("vocal-separation-agent", "Vocal Separation Agent", "audio_voice", "Orchestrates Demucs stem separation workflows and verifies stem quality.", ["text_generation", "tool_calling"]),
    ("audio-enhancement-agent", "Audio Enhancement Agent", "audio_voice", "Recommends EQ, loudness normalization, and noise reduction DSP presets.", ["text_generation", "tool_calling"]),
    ("audio-analysis-agent", "Audio Analysis Agent", "audio_voice", "Inspects audio metadata, duration, loudness, sample rate, and technical health.", ["text_generation", "audio_analysis"]),
    ("audio-mastering-assistant", "Audio Mastering Assistant", "audio_voice", "Advises on LUFS targets, stereo balance, and final export loudness.", ["text_generation"]),
    ("audio-metadata-agent", "Audio Metadata Agent", "audio_voice", "Generates clean track titles, genre tags, BPM notes, and catalog metadata.", ["text_generation", "json_mode"]),
    # Language & Intelligence Agents (5)
    ("khmer-language-specialist", "Khmer Language Specialist", "language_intelligence", "Ensures accurate Khmer orthography, tone, and UX localization quality.", ["text_generation", "khmer_language"]),
    ("translation-agent", "Translation Agent", "language_intelligence", "Translates Khmer, English, and regional content while preserving nuance.", ["text_generation", "multilingual"]),
    ("proofreading-agent", "Proofreading Agent", "language_intelligence", "Audits copy, lyrics, and documentation for grammar and clarity.", ["text_generation"]),
    ("research-agent", "Research Agent", "language_intelligence", "Synthesizes internal docs, platform records, and technical findings.", ["text_generation", "reasoning"]),
    ("general-ai-assistant", "General AI Assistant", "language_intelligence", "Main generalist assistant capable of routing complex admin requests.", ["text_generation", "tool_calling"]),
    # Platform Operations Agents (8)
    ("user-support-agent", "User Support Agent", "platform_operations", "Assists admins in triaging user support tickets and abuse reports.", ["text_generation", "tool_calling"]),
    ("system-monitoring-agent", "System Monitoring Agent", "platform_operations", "Inspects worker health, queue depth, latency, and service error rates.", ["text_generation", "tool_calling"]),
    ("security-analysis-agent", "Security Analysis Agent", "platform_operations", "Reviews audit logs, failed logins, RBAC anomalies, and security posture.", ["text_generation", "reasoning", "tool_calling"]),
    ("database-assistant", "Database Assistant", "platform_operations", "Inspects schema ownership and read-only diagnostics without destructive writes.", ["text_generation", "code_analysis"]),
    ("developer-assistant", "Developer Assistant", "platform_operations", "Searches repository files, reviews code architecture, and inspects test results.", ["text_generation", "code_analysis", "tool_calling"]),
    ("deployment-assistant", "Deployment Assistant", "platform_operations", "Reviews Cloudflare Workers, Neon, R2, and RunPod deployment checklists.", ["text_generation", "reasoning"]),
    ("analytics-agent", "Analytics Agent", "platform_operations", "Summarizes real platform usage, generation job success rates, and credit trends.", ["text_generation", "tool_calling"]),
    ("admin-operations-agent", "Admin Operations Agent", "platform_operations", "Coordinates cross-module admin operational workflows with approval checkpoints.", ["text_generation", "tool_calling"]),
]


def ensure_ai_agent_registry_seeded(db: Session) -> dict[str, int]:
    """Idempotently seed initial providers, models, and all 29 agents."""
    created_providers = 0
    created_models = 0
    created_agents = 0

    deleted_row = db.scalar(select(SystemSetting).where(SystemSetting.key == "deleted_ai_provider_slugs"))
    deleted_slugs = set((deleted_row.value_json or {}).get("slugs", [])) if deleted_row else set()

    provider_by_slug: dict[str, AiProvider] = {}
    for p in INITIAL_PROVIDERS:
        if p["slug"] in deleted_slugs:
            continue
        existing = db.scalar(select(AiProvider).where(AiProvider.slug == p["slug"]))
        if existing is None:
            existing = AiProvider(
                slug=p["slug"],
                name=p["name"],
                provider_kind=p["provider_kind"],
                api_base_url=p["api_base_url"],
                status="configured",
                enabled=False,
                default_model_id=p["default_model_id"],
                request_limit_per_minute=p["request_limit_per_minute"],
                monthly_budget_usd=p["monthly_budget_usd"],
            )
            db.add(existing)
            db.flush()
            created_providers += 1
        provider_by_slug[p["slug"]] = existing

    for prov_slug, model_id, display_name, mtype, caps, ctx, in_fmt, out_fmt, pricing in INITIAL_MODELS:
        prov = provider_by_slug.get(prov_slug)
        if prov is None:
            continue
        existing_m = db.scalar(
            select(AiModel).where(AiModel.provider_id == prov.id, AiModel.model_id == model_id)
        )
        if existing_m is None:
            db.add(
                AiModel(
                    provider_id=prov.id,
                    model_id=model_id,
                    display_name=display_name,
                    model_type=mtype,
                    capabilities_json=caps,
                    context_window=ctx,
                    input_formats_json=in_fmt,
                    output_formats_json=out_fmt,
                    pricing_json=pricing,
                    availability="configured",
                    status="configured",
                    version="1.0",
                )
            )
            created_models += 1

    all_provider_slugs = list(provider_by_slug.keys())
    for slug, name, category, desc, caps in INITIAL_AGENTS:
        existing_a = db.scalar(select(AiAgent).where(AiAgent.slug == slug))
        if existing_a is None:
            db.add(
                AiAgent(
                    slug=slug,
                    name=name,
                    description=desc,
                    category=category,
                    capabilities_json=caps,
                    supported_providers_json=all_provider_slugs,
                    supported_models_json=[],
                    system_instructions=f"You are the {name} for MusicKH AI. {desc}",
                    tool_permissions_json=[],
                    access_scope="admin_only",
                    usage_limit_per_hour=100,
                    cost_limit_usd_per_day=10.0,
                    timeout_seconds=60,
                    max_retries=2,
                    enabled=True,
                    status="configured",
                    version="1.0.0",
                    health_status="unknown",
                )
            )
            created_agents += 1

    if created_providers or created_models or created_agents:
        db.commit()

    return {
        "created_providers": created_providers,
        "created_models": created_models,
        "created_agents": created_agents,
    }
