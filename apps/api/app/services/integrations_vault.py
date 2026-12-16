"""Encrypted Website Integrations Vault (OAuth, SMTP Email, Cloudflare R2).

Allows SUPER_ADMIN to configure website integrations directly from the Admin
Dashboard without storing plaintext secrets in the database or exposing secrets
in API responses. Runtime consumers read the encrypted DB vault first and fall
back cleanly to environment variables (`.env`).
"""

from __future__ import annotations

import copy
import os
import threading
import time
from datetime import datetime, timezone
from typing import Any, Dict, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.all_models import SystemSetting
from app.services.secret_vault import decrypt_secret, encrypt_secret, mask_api_key

VAULT_KEY_PREFIX = "vault_integration:"
CUSTOM_SERVICE_PREFIX = "vault_custom_service:"

_VAULT_CACHE_TTL_SECONDS = 10.0
_VAULT_CACHE_LOCK = threading.Lock()
_VAULT_CACHE: Dict[str, tuple[float, Dict[str, Any]]] = {}


def invalidate_integration_vault_cache(provider: Optional[str] = None) -> None:
    with _VAULT_CACHE_LOCK:
        if provider:
            _VAULT_CACHE.pop(provider, None)
        else:
            _VAULT_CACHE.clear()

DEFAULT_UI_PROVIDERS = (
    "google_oauth",
    "facebook_oauth",
    "apple_oauth",
    "discord_oauth",
    "smtp_email",
    "cloudflare_r2",
    "runpod_gpu",
    "huggingface_hub",
    "telegram_bot",
    "cloudflare_turnstile",
    "payment_gateway",
)

SUPPORTED_PROVIDERS: Dict[str, Dict[str, Any]] = {
    "google_oauth": {
        "public_fields": ("client_id",),
        "secret_fields": ("client_secret",),
        "required_fields": ("client_id", "client_secret"),
    },
    "facebook_oauth": {
        "public_fields": ("app_id",),
        "secret_fields": ("app_secret",),
        "required_fields": ("app_id", "app_secret"),
    },
    "apple_oauth": {
        "public_fields": ("client_id", "team_id", "key_id"),
        "secret_fields": ("private_key",),
        "required_fields": ("client_id", "team_id", "key_id", "private_key"),
    },
    "smtp_email": {
        "public_fields": ("host", "port", "username", "from_email", "tls_mode"),
        "secret_fields": ("password",),
        "required_fields": ("host", "port", "from_email"),
    },
    "cloudflare_r2": {
        "public_fields": ("account_id", "bucket_name", "public_url", "access_key_id"),
        "secret_fields": ("secret_access_key",),
        "required_fields": ("account_id", "bucket_name", "access_key_id", "secret_access_key"),
    },
    "runpod_gpu": {
        "public_fields": ("provider", "worker_url", "gpu_type_id", "pod_template_id", "timeout_seconds", "max_concurrent_jobs"),
        "secret_fields": ("api_key", "shared_secret"),
        "required_fields": ("worker_url",),
    },
    "payment_gateway": {
        "public_fields": ("gateway", "merchant_id", "public_key", "currency"),
        "secret_fields": ("api_secret", "webhook_secret"),
        "required_fields": ("gateway", "merchant_id", "api_secret"),
    },
    "discord_oauth": {
        "public_fields": ("client_id",),
        "secret_fields": ("client_secret",),
        "required_fields": ("client_id", "client_secret"),
    },
    "huggingface_hub": {
        "public_fields": ("default_repo",),
        "secret_fields": ("hf_token",),
        "required_fields": ("hf_token",),
    },
    "telegram_bot": {
        "public_fields": ("admin_chat_id",),
        "secret_fields": ("bot_token",),
        "required_fields": ("bot_token", "admin_chat_id"),
    },
    "cloudflare_turnstile": {
        "public_fields": ("site_key",),
        "secret_fields": ("secret_key",),
        "required_fields": ("site_key", "secret_key"),
    },
}


def _vault_key(provider: str) -> str:
    return f"{VAULT_KEY_PREFIX}{provider}"


def _env_defaults(provider: str, settings: Any = None) -> Dict[str, str]:
    settings = settings or get_settings()
    if provider == "google_oauth":
        return {
            "client_id": getattr(settings, "GOOGLE_CLIENT_ID", "") or "",
            "client_secret": getattr(settings, "GOOGLE_CLIENT_SECRET", "") or "",
        }
    if provider == "facebook_oauth":
        return {
            "app_id": getattr(settings, "FACEBOOK_APP_ID", "") or "",
            "app_secret": getattr(settings, "FACEBOOK_APP_SECRET", "") or "",
        }
    if provider == "apple_oauth":
        return {
            "client_id": getattr(settings, "APPLE_CLIENT_ID", "") or "",
            "team_id": getattr(settings, "APPLE_TEAM_ID", "") or "",
            "key_id": getattr(settings, "APPLE_KEY_ID", "") or "",
            "private_key": getattr(settings, "APPLE_PRIVATE_KEY", "") or "",
        }
    if provider == "smtp_email":
        return {
            "host": os.getenv("SMTP_HOST", ""),
            "port": os.getenv("SMTP_PORT", ""),
            "username": os.getenv("SMTP_USERNAME", ""),
            "from_email": os.getenv("SMTP_FROM_EMAIL", ""),
            "tls_mode": os.getenv("SMTP_TLS_MODE", ""),
            "password": os.getenv("SMTP_PASSWORD", ""),
        }
    if provider == "cloudflare_r2":
        return {
            "account_id": getattr(settings, "R2_ACCOUNT_ID", "") or os.getenv("R2_ACCOUNT_ID", ""),
            "bucket_name": getattr(settings, "R2_BUCKET_NAME", "") or os.getenv("R2_BUCKET_NAME", ""),
            "public_url": getattr(settings, "R2_PUBLIC_URL", "") or os.getenv("R2_PUBLIC_URL", ""),
            "access_key_id": getattr(settings, "R2_ACCESS_KEY_ID", "") or os.getenv("R2_ACCESS_KEY_ID", ""),
            "secret_access_key": getattr(settings, "R2_SECRET_ACCESS_KEY", "") or os.getenv("R2_SECRET_ACCESS_KEY", ""),
        }
    if provider == "runpod_gpu":
        return {
            "provider": getattr(settings, "GPU_PROVIDER", "") or os.getenv("GPU_PROVIDER", "") or "",
            "worker_url": getattr(settings, "GPU_WORKER_URL", "") or getattr(settings, "RUNPOD_WORKER_URL", "") or "",
            "gpu_type_id": getattr(settings, "RUNPOD_GPU_TYPE_ID", "") or os.getenv("RUNPOD_GPU_TYPE_ID", "") or "",
            "pod_template_id": getattr(settings, "RUNPOD_POD_TEMPLATE_ID", "") or "",
            "timeout_seconds": str(getattr(settings, "GPU_WORKER_TIMEOUT_SECONDS", "") or os.getenv("GPU_WORKER_TIMEOUT_SECONDS", "") or ""),
            "max_concurrent_jobs": str(getattr(settings, "GPU_MAX_CONCURRENT_JOBS", "") or os.getenv("GPU_MAX_CONCURRENT_JOBS", "") or ""),
            "api_key": getattr(settings, "RUNPOD_API_KEY", "") or "",
            "shared_secret": getattr(settings, "GPU_WORKER_SHARED_SECRET", "") or "",
        }
    if provider == "payment_gateway":
        return {
            "gateway": os.getenv("PAYMENT_GATEWAY", ""),
            "merchant_id": os.getenv("PAYMENT_MERCHANT_ID", ""),
            "public_key": os.getenv("PAYMENT_PUBLIC_KEY", ""),
            "currency": os.getenv("PAYMENT_CURRENCY", ""),
            "api_secret": os.getenv("PAYMENT_API_SECRET", ""),
            "webhook_secret": os.getenv("PAYMENT_WEBHOOK_SECRET", ""),
        }
    if provider == "discord_oauth":
        return {
            "client_id": getattr(settings, "DISCORD_CLIENT_ID", "") or "",
            "client_secret": getattr(settings, "DISCORD_CLIENT_SECRET", "") or "",
        }
    if provider == "huggingface_hub":
        return {
            "default_repo": os.getenv("HF_DEFAULT_REPO", ""),
            "hf_token": os.getenv("HF_TOKEN", "") or os.getenv("HUGGINGFACE_HUB_TOKEN", ""),
        }
    if provider == "telegram_bot":
        return {
            "admin_chat_id": os.getenv("TELEGRAM_ADMIN_CHAT_ID", "") or os.getenv("TELEGRAM_CHAT_ID", ""),
            "bot_token": os.getenv("TELEGRAM_BOT_TOKEN", ""),
        }
    if provider == "cloudflare_turnstile":
        return {
            "site_key": os.getenv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "") or os.getenv("TURNSTILE_SITE_KEY", ""),
            "secret_key": os.getenv("TURNSTILE_SECRET_KEY", ""),
        }
    return {}


def resolve_integration_runtime(
    db: Optional[Session],
    provider: str,
    settings: Any = None,
) -> Dict[str, Any]:
    """Resolve active runtime credentials (DB encrypted vault takes priority over .env)."""
    spec = SUPPORTED_PROVIDERS[provider]
    env_vals = _env_defaults(provider, settings=settings)

    row = db.scalar(select(SystemSetting).where(SystemSetting.key == _vault_key(provider))) if db is not None else None
    if row and isinstance(row.value_json, dict) and row.value_json.get("enabled", True):
        data = row.value_json
        public_map = data.get("public", {}) if isinstance(data.get("public"), dict) else {}
        secrets_map = data.get("secrets", {}) if isinstance(data.get("secrets"), dict) else {}

        resolved: Dict[str, str] = {}
        for f in spec["public_fields"]:
            resolved[f] = str(public_map.get(f, "") or "").strip() or env_vals.get(f, "")
        for f in spec["secret_fields"]:
            enc = secrets_map.get(f)
            if isinstance(enc, dict) and enc.get("ciphertext_b64") and enc.get("nonce_b64") and enc.get("key_version"):
                try:
                    resolved[f] = decrypt_secret(enc["ciphertext_b64"], enc["nonce_b64"], enc["key_version"])
                except Exception:
                    resolved[f] = env_vals.get(f, "")
            else:
                resolved[f] = env_vals.get(f, "")
        configured = all(bool(resolved.get(req, "").strip()) for req in spec["required_fields"])
        return {"configured": configured, "source": "dashboard" if configured else "not_configured", "values": resolved}

    configured = all(bool(env_vals.get(req, "").strip()) for req in spec["required_fields"])
    return {"configured": configured, "source": "env" if configured else "not_configured", "values": env_vals}


def resolve_integration_runtime_safe(
    provider: str,
    *,
    db: Optional[Session] = None,
    settings: Any = None,
) -> Dict[str, Any]:
    """Safely resolve active integration credentials with or without an active DB session."""
    now_mono = time.monotonic()
    with _VAULT_CACHE_LOCK:
        cached = _VAULT_CACHE.get(provider)
        if cached and now_mono < cached[0]:
            return copy.deepcopy(cached[1])

    if db is not None:
        try:
            res = resolve_integration_runtime(db, provider, settings=settings)
        except Exception:
            res = resolve_integration_runtime(None, provider, settings=settings)
    else:
        try:
            from app.db.session import SessionLocal

            with SessionLocal() as session:
                res = resolve_integration_runtime(session, provider, settings=settings)
        except Exception:
            res = resolve_integration_runtime(None, provider, settings=settings)

    with _VAULT_CACHE_LOCK:
        _VAULT_CACHE[provider] = (time.monotonic() + _VAULT_CACHE_TTL_SECONDS, copy.deepcopy(res))
    return res


def get_integration_safe_view(db: Session, provider: str) -> Dict[str, Any]:
    """Return safe UI metadata (never returns plaintext secrets)."""
    spec = SUPPORTED_PROVIDERS[provider]
    env_vals = _env_defaults(provider)
    row = db.scalar(select(SystemSetting).where(SystemSetting.key == _vault_key(provider)))

    has_db = bool(row and isinstance(row.value_json, dict))
    data = row.value_json if has_db and isinstance(row.value_json, dict) else {}
    enabled = bool(data.get("enabled", True)) if has_db else True
    public_map = data.get("public", {}) if isinstance(data.get("public"), dict) else {}
    secrets_map = data.get("secrets", {}) if isinstance(data.get("secrets"), dict) else {}

    public_out: Dict[str, str] = {}
    for f in spec["public_fields"]:
        public_out[f] = str(public_map.get(f, "") or "").strip() if has_db else env_vals.get(f, "")

    secret_hints: Dict[str, Optional[str]] = {}
    for f in spec["secret_fields"]:
        enc = secrets_map.get(f)
        if isinstance(enc, dict) and enc.get("key_hint"):
            secret_hints[f] = str(enc["key_hint"])
        elif not has_db and env_vals.get(f):
            secret_hints[f] = mask_api_key(env_vals[f])
        else:
            secret_hints[f] = None

    runtime = resolve_integration_runtime(db, provider)
    return {
        "provider": provider,
        "enabled": enabled,
        "configured": runtime["configured"],
        "source": runtime["source"],
        "public": public_out,
        "secret_hints": secret_hints,
        "updated_at": data.get("updated_at") if has_db else None,
        "updated_by": data.get("updated_by") if has_db else None,
    }


def save_integration_vault(
    db: Session,
    provider: str,
    *,
    enabled: bool,
    public_fields: Dict[str, str],
    secret_fields: Dict[str, str],
    actor_email: str,
) -> Dict[str, Any]:
    spec = SUPPORTED_PROVIDERS[provider]
    row = db.scalar(select(SystemSetting).where(SystemSetting.key == _vault_key(provider)))
    existing = row.value_json if row and isinstance(row.value_json, dict) else {}
    existing_secrets = existing.get("secrets", {}) if isinstance(existing.get("secrets"), dict) else {}

    clean_public: Dict[str, str] = {}
    for f in spec["public_fields"]:
        clean_public[f] = str(public_fields.get(f, "") or "").strip()

    new_secrets: Dict[str, Any] = dict(existing_secrets)
    for f in spec["secret_fields"]:
        raw = str(secret_fields.get(f, "") or "").strip()
        if raw:
            enc = encrypt_secret(raw)
            new_secrets[f] = {
                "ciphertext_b64": enc.ciphertext_b64,
                "nonce_b64": enc.nonce_b64,
                "key_version": enc.key_version,
                "key_hint": enc.key_hint,
            }

    payload = {
        "enabled": bool(enabled),
        "public": clean_public,
        "secrets": new_secrets,
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "updated_by": actor_email,
    }
    if not row:
        db.add(
            SystemSetting(
                key=_vault_key(provider),
                value_json=payload,
                description=f"Encrypted dashboard integration credentials for {provider}",
            )
        )
    else:
        row.value_json = payload
    db.flush()
    invalidate_integration_vault_cache(provider)
    safe_view = get_integration_safe_view(db, provider)
    safe_view["vault_key"] = _vault_key(provider)
    safe_view["customer_vault_row"] = "present"
    return safe_view


def clear_integration_vault(db: Session, provider: str) -> Dict[str, Any]:
    row = db.scalar(select(SystemSetting).where(SystemSetting.key == _vault_key(provider)))
    if row:
        db.delete(row)
        db.flush()
    invalidate_integration_vault_cache(provider)
    return get_integration_safe_view(db, provider)


def _slugify_service(name: str) -> str:
    clean = "".join(ch if ch.isalnum() else "-" for ch in name.strip().lower())
    clean = "-".join(part for part in clean.split("-") if part)
    return clean[:48] or "custom-service"


def list_custom_services(db: Session) -> list[Dict[str, Any]]:
    rows = db.scalars(
        select(SystemSetting).where(SystemSetting.key.like(f"{CUSTOM_SERVICE_PREFIX}%"))
    ).all()
    out: list[Dict[str, Any]] = []
    for r in rows:
        data = r.value_json if isinstance(r.value_json, dict) else {}
        slug = r.key.replace(CUSTOM_SERVICE_PREFIX, "", 1)
        sec = data.get("secret") if isinstance(data.get("secret"), dict) else {}
        has_secret = bool(sec.get("ciphertext_b64"))
        out.append(
            {
                "slug": slug,
                "name": str(data.get("name", slug)),
                "category": str(data.get("category", "other")),
                "enabled": bool(data.get("enabled", True)),
                "endpoint_url": str(data.get("endpoint_url", "")),
                "public_key": str(data.get("public_key", "")),
                "notes": str(data.get("notes", "")),
                "secret_hint": str(sec.get("key_hint")) if sec.get("key_hint") else None,
                "configured": bool(data.get("enabled", True) and (data.get("endpoint_url") or data.get("public_key") or has_secret)),
                "updated_at": data.get("updated_at"),
                "updated_by": data.get("updated_by"),
            }
        )
    return sorted(out, key=lambda item: item["name"].lower())


def upsert_custom_service(
    db: Session,
    *,
    name: str,
    category: str,
    endpoint_url: str,
    public_key: str,
    api_secret: str,
    notes: str,
    enabled: bool,
    actor_email: str,
    slug: Optional[str] = None,
) -> Dict[str, Any]:
    target_slug = _slugify_service(slug or name)
    key = f"{CUSTOM_SERVICE_PREFIX}{target_slug}"
    row = db.scalar(select(SystemSetting).where(SystemSetting.key == key))
    existing = row.value_json if row and isinstance(row.value_json, dict) else {}
    secret_obj = existing.get("secret") if isinstance(existing.get("secret"), dict) else {}

    if api_secret.strip():
        enc = encrypt_secret(api_secret.strip())
        secret_obj = {
            "ciphertext_b64": enc.ciphertext_b64,
            "nonce_b64": enc.nonce_b64,
            "key_version": enc.key_version,
            "key_hint": enc.key_hint,
        }

    payload = {
        "name": name.strip(),
        "category": category.strip().lower() or "other",
        "enabled": bool(enabled),
        "endpoint_url": endpoint_url.strip(),
        "public_key": public_key.strip(),
        "notes": notes.strip(),
        "secret": secret_obj,
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "updated_by": actor_email,
    }
    if not row:
        db.add(SystemSetting(key=key, value_json=payload, description=f"Encrypted custom service: {name.strip()}"))
    else:
        row.value_json = payload
    db.flush()
    return next(item for item in list_custom_services(db) if item["slug"] == target_slug)


def delete_custom_service(db: Session, slug: str) -> bool:
    key = f"{CUSTOM_SERVICE_PREFIX}{slug}"
    row = db.scalar(select(SystemSetting).where(SystemSetting.key == key))
    if not row:
        return False
    db.delete(row)
    db.flush()
    return True


def resolve_custom_service_runtime(
    db: Session,
    *,
    slug: Optional[str] = None,
    category: Optional[str] = None,
) -> Optional[Dict[str, Any]]:
    """Resolve an active custom service by slug or category with decrypted secret."""
    if slug:
        rows = db.scalars(
            select(SystemSetting).where(SystemSetting.key == f"{CUSTOM_SERVICE_PREFIX}{_slugify_service(slug)}")
        ).all()
    else:
        rows = db.scalars(
            select(SystemSetting).where(SystemSetting.key.like(f"{CUSTOM_SERVICE_PREFIX}%"))
        ).all()

    target_cat = category.strip().lower() if category else None
    for row in rows:
        data = row.value_json if isinstance(row.value_json, dict) else {}
        if not data.get("enabled", True):
            continue
        row_cat = str(data.get("category", "other")).strip().lower()
        if target_cat and row_cat != target_cat:
            continue
        sec = data.get("secret") if isinstance(data.get("secret"), dict) else {}
        decrypted_secret = ""
        if sec.get("ciphertext_b64") and sec.get("nonce_b64") and sec.get("key_version"):
            try:
                decrypted_secret = decrypt_secret(sec["ciphertext_b64"], sec["nonce_b64"], sec["key_version"])
            except Exception:
                decrypted_secret = ""
        return {
            "slug": row.key.replace(CUSTOM_SERVICE_PREFIX, "", 1),
            "name": str(data.get("name", "")),
            "category": row_cat,
            "endpoint_url": str(data.get("endpoint_url", "")),
            "public_key": str(data.get("public_key", "")),
            "api_secret": decrypted_secret,
            "notes": str(data.get("notes", "")),
        }
    return None


def resolve_custom_service_runtime_safe(
    *,
    slug: Optional[str] = None,
    category: Optional[str] = None,
    db: Optional[Session] = None,
) -> Optional[Dict[str, Any]]:
    """Safely resolve a custom service from Admin Vault with or without an active DB session."""
    if db is not None:
        try:
            return resolve_custom_service_runtime(db, slug=slug, category=category)
        except Exception:
            return None
    try:
        from app.db.session import SessionLocal

        with SessionLocal() as session:
            return resolve_custom_service_runtime(session, slug=slug, category=category)
    except Exception:
        return None
