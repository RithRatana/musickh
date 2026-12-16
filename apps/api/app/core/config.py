from functools import lru_cache
import os
from pathlib import Path
from typing import List, Optional


_REPOSITORY_ROOT = Path(__file__).resolve().parents[4]


def _environment_file() -> Optional[Path]:
    requested_file = os.environ.get("MUSICKH_ENV_FILE")
    if requested_file:
        if requested_file not in (".env.development", ".env.production"):
            raise ValueError(
                "MUSICKH_ENV_FILE must be .env.development or .env.production."
            )
        return _REPOSITORY_ROOT / requested_file

    app_env = os.environ.get("APP_ENV", "development").lower().strip()
    if app_env in ("production", "prod"):
        return _REPOSITORY_ROOT / ".env.production"
    if app_env in ("development", "dev"):
        return _REPOSITORY_ROOT / ".env.development"
    return None


_SETTINGS_ENV_FILE = _environment_file()


try:
    from pydantic_settings import BaseSettings, SettingsConfigDict
    _HAS_PYDANTIC_V2 = True
except ImportError:
    from pydantic import BaseSettings  # type: ignore
    SettingsConfigDict = None  # type: ignore
    _HAS_PYDANTIC_V2 = False


class Settings(BaseSettings):
    if _HAS_PYDANTIC_V2:
        model_config = SettingsConfigDict(
            env_file=_SETTINGS_ENV_FILE,
            env_file_encoding="utf-8",
            extra="ignore",
        )
    else:
        class Config:
            env_file = _SETTINGS_ENV_FILE
            env_file_encoding = "utf-8"
            extra = "ignore"

    APP_ENV: str = "development"
    APP_NAME: str = "KH MUSIC AI VOICE"
    DEBUG: bool = False
    AI_MOCK_MODE: bool = True

    FRONTEND_URL: str = "http://localhost:3000"
    APP_URL: str = "https://app.musickh.com"
    STUDIO_URL: str = "https://studio.musickh.com"
    ADMIN_URL: str = "https://admin.musickh.com"
    ADMIN_JAVA_API_URL: str = ""
    API_PUBLIC_URL: str = "http://localhost:8000"
    CORS_ORIGINS: str = (
        "http://localhost:3000,http://127.0.0.1:3000,"
        "http://admin.localhost:3000,http://studio.localhost:3000"
    )

    SECRET_KEY: str = "dev-only-insecure-change-me-in-production-32bytes"
    CSRF_SECRET_KEY: str = "dev-only-csrf-change-me-in-production-32bytes"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    SESSION_EXPIRE_DAYS: int = 7
    COOKIE_SECURE: bool = False
    COOKIE_SAMESITE: str = "lax"
    # Set to ".musickh.com" in production so app.musickh.com auth shares session with studio.musickh.com.
    # Admin sessions always remain host-only (domain=None) on admin.musickh.com.
    USER_COOKIE_DOMAIN: str = ""
    ADMIN_COOKIE_NAME: str = "kh_admin_session"

    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    GOOGLE_OAUTH_CLIENT_ID: str = ""
    GOOGLE_OAUTH_CLIENT_SECRET: str = ""
    APPLE_CLIENT_ID: str = ""
    APPLE_TEAM_ID: str = ""
    APPLE_KEY_ID: str = ""
    APPLE_PRIVATE_KEY: str = ""
    FACEBOOK_APP_ID: str = ""
    FACEBOOK_APP_SECRET: str = ""
    DISCORD_CLIENT_ID: str = ""
    DISCORD_CLIENT_SECRET: str = ""
    PROVIDER_SECRETS_MASTER_KEY: str = ""
    INTERNAL_SERVICE_TOKEN: str = ""
    SMTP_HOST: str = ""
    RESEND_API_KEY: str = ""
    RESEND_FROM_EMAIL: str = "MusicKH AI <no-reply@musickh.com>"
    PASSWORD_RESET_URL: str = "https://app.musickh.com/forgot-password"

    PYTHON_DATABASE_URL: str = ""
    REDIS_URL: str = "redis://localhost:6379/0"
    QUEUE_BACKEND: str = "redis-streams"
    RABBITMQ_URL: str = ""
    ALLOW_IN_MEMORY_FALLBACK: bool = True
    JOB_TIMEOUT_SECONDS: int = 900
    MAX_JOB_RETRIES: int = 2
    OUTBOX_DISPATCH_ENABLED: bool = True
    OUTBOX_POLL_INTERVAL_SECONDS: int = 3

    STORAGE_BACKEND: str = "local"  # "local" | "r2"
    LOCAL_STORAGE_PATH: str = "./storage_data"
    R2_ACCOUNT_ID: str = ""
    R2_ACCESS_KEY_ID: str = ""
    R2_SECRET_ACCESS_KEY: str = ""
    R2_BUCKET_NAME: str = "kh-music-ai-voice-private"
    R2_ENDPOINT_URL: str = ""
    SIGNED_URL_EXPIRE_SECONDS: int = 900

    MAX_UPLOAD_SIZE_MB: int = 50
    MAX_AUDIO_DURATION_SECONDS: int = 600

    GPU_PROVIDER: str = "mock"  # "mock" | "runpod_pod" | "vast_ai"
    GPU_WORKER_URL: str = ""
    RUNPOD_API_KEY: str = ""
    RUNPOD_POD_TEMPLATE_ID: str = ""
    RUNPOD_GPU_TYPE_ID: str = "NVIDIA GeForce RTX 4090"
    RUNPOD_WORKER_URL: str = "http://localhost:8100"
    VAST_API_KEY: str = ""
    VAST_INSTANCE_ID: str = ""
    GPU_WORKER_SHARED_SECRET: str = ""
    GPU_STARTUP_TIMEOUT_SECONDS: int = 180
    GPU_IDLE_SHUTDOWN_SECONDS: int = 600
    GPU_MAX_CONCURRENT_JOBS: int = 2
    GPU_DAILY_SPEND_LIMIT_USD: float = 25.00

    @property
    def effective_database_url(self) -> str:
        """Return the Customer-only SQLAlchemy URL, rejecting every fallback."""
        url = self.PYTHON_DATABASE_URL.strip()
        if url.lower().startswith("jdbc:"):
            raise ValueError(
                "Invalid PYTHON_DATABASE_URL: Java JDBC URL ('jdbc:...') "
                "cannot be used by Python SQLAlchemy. Use 'postgresql+psycopg://...'."
            )
        if not url:
            raise ValueError(
                "PYTHON_DATABASE_URL must be configured; DATABASE_URL is not accepted "
                "as a fallback."
            )
        return url

    @property
    def effective_google_client_id(self) -> str:
        return (self.GOOGLE_CLIENT_ID or self.GOOGLE_OAUTH_CLIENT_ID or "").strip()

    @property
    def effective_google_client_secret(self) -> str:
        return (self.GOOGLE_CLIENT_SECRET or self.GOOGLE_OAUTH_CLIENT_SECRET or "").strip()

    @property
    def effective_gpu_worker_url(self) -> str:
        """Canonical internal GPU worker URL (prefers GPU_WORKER_URL, falls back to RUNPOD_WORKER_URL)."""
        return (self.GPU_WORKER_URL or self.RUNPOD_WORKER_URL or "").strip()

    def validate_production_config(self) -> List[str]:
        """Validate production runtime configuration without leaking any secret values."""
        errors: List[str] = []
        try:
            db_url = self.effective_database_url
        except ValueError as exc:
            errors.append(str(exc))
            db_url = ""

        if not self.is_production:
            return errors

        if self.DEBUG:
            errors.append("DEBUG must be false in production.")
        if not self.COOKIE_SECURE:
            errors.append("COOKIE_SECURE must be true in production.")
        if self.AI_MOCK_MODE or self.GPU_PROVIDER == "mock":
            errors.append("AI_MOCK_MODE must be false and GPU_PROVIDER must not be 'mock' in production.")
        if not db_url or "localhost" in db_url or "127.0.0.1" in db_url:
            errors.append("PYTHON_DATABASE_URL must point to a remote Neon PostgreSQL host in production.")
        if db_url.startswith("postgresql") and "sslmode=require" not in db_url:
            errors.append("PYTHON_DATABASE_URL must enforce sslmode=require in production.")
        for key_name in ("SECRET_KEY", "CSRF_SECRET_KEY"):
            val = getattr(self, key_name, "") or ""
            if len(val) < 32 or "dev-only" in val.lower() or "change_me" in val.lower() or "__SET_" in val:
                errors.append(f"{key_name} must be a cryptographically secure secret (>= 32 chars) in production.")
        if not (
            self.REDIS_URL.startswith("rediss://")
            or self.REDIS_URL.startswith("redis://redis:")
            or "@redis:" in self.REDIS_URL
        ):
            errors.append(
                "REDIS_URL must use TLS ('rediss://') or private Docker network ('redis://redis:6379/0') in production."
            )
        if not self.API_PUBLIC_URL.startswith("https://"):
            errors.append("API_PUBLIC_URL must use https:// in production.")
        if any(o.startswith("http://") or "localhost" in o for o in self.cors_origins_list):
            errors.append("CORS_ORIGINS must contain only HTTPS production origins (no localhost or http://).")
        if self.STORAGE_BACKEND == "r2":
            r2_vals: dict = {}
            try:
                from app.services.integrations_vault import resolve_integration_runtime_safe

                r2_rt = resolve_integration_runtime_safe("cloudflare_r2", settings=self)
                if isinstance(r2_rt.get("values"), dict):
                    r2_vals = r2_rt["values"]
            except Exception:
                r2_vals = {}
            r2_account = (r2_vals.get("account_id") or self.R2_ACCOUNT_ID or "").strip()
            r2_access = (r2_vals.get("access_key_id") or self.R2_ACCESS_KEY_ID or "").strip()
            r2_secret = (r2_vals.get("secret_access_key") or self.R2_SECRET_ACCESS_KEY or "").strip()
            r2_endpoint = (
                self.R2_ENDPOINT_URL
                or (f"https://{r2_account}.r2.cloudflarestorage.com" if r2_account else "")
            ).strip()
            if not r2_account:
                errors.append("R2_ACCOUNT_ID must be configured in Admin Integrations Vault or .env when STORAGE_BACKEND=r2.")
            if not r2_access:
                errors.append("R2_ACCESS_KEY_ID must be configured in Admin Integrations Vault or .env when STORAGE_BACKEND=r2.")
            if not r2_secret:
                errors.append("R2_SECRET_ACCESS_KEY must be configured in Admin Integrations Vault or .env when STORAGE_BACKEND=r2.")
            if r2_endpoint and not r2_endpoint.startswith("https://"):
                errors.append("R2 endpoint must start with https:// when STORAGE_BACKEND=r2.")

        gpu_vals: dict = {}
        try:
            from app.services.integrations_vault import resolve_integration_runtime_safe

            gpu_rt = resolve_integration_runtime_safe("runpod_gpu", settings=self)
            if isinstance(gpu_rt.get("values"), dict):
                gpu_vals = gpu_rt["values"]
        except Exception:
            gpu_vals = {}
        vault_worker_url = (gpu_vals.get("worker_url") or "").strip().lower()
        configured_worker_url = self.effective_gpu_worker_url.strip().lower()
        # Ignore stale/local placeholder values from the vault when an explicit remote
        # endpoint is configured in the environment.
        worker_url = (
            vault_worker_url
            if vault_worker_url.startswith(("https://", "http://"))
            and "localhost" not in vault_worker_url
            and "127.0.0.1" not in vault_worker_url
            else configured_worker_url
        )
        effective_gpu_provider = (gpu_vals.get("provider") or self.GPU_PROVIDER or "").strip().lower()
        is_vast = effective_gpu_provider == "vast_ai"
        has_vast_api = bool(
            (gpu_vals.get("api_key") or self.VAST_API_KEY)
            and (gpu_vals.get("pod_template_id") or self.VAST_INSTANCE_ID)
        )
        if is_vast:
            if (not worker_url or "localhost" in worker_url or "127.0.0.1" in worker_url) and not has_vast_api:
                errors.append(
                    "GPU Worker URL or Vast.ai credentials must be configured in Admin Integrations Vault or .env in production."
                )
        elif not worker_url.startswith(("https://", "http://")) or "localhost" in worker_url or "127.0.0.1" in worker_url:
            errors.append(
                "GPU_WORKER_URL (or RUNPOD_WORKER_URL) must be configured as a remote endpoint in Admin Integrations Vault or .env in production."
            )
        return errors

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def max_upload_bytes(self) -> int:
        return self.MAX_UPLOAD_SIZE_MB * 1024 * 1024

    @property
    def is_production(self) -> bool:
        return self.APP_ENV.lower().strip() in ("production", "prod")

    @property
    def ai_execution_mode(self) -> str:
        if self.AI_MOCK_MODE or self.GPU_PROVIDER == "mock":
            return "mock_dev"
        return "remote_gpu"

    def check_ai_provider_available(self, service_name: str) -> Optional[str]:
        """
        Production safety guard: never allow silent fallback to mock/synthetic AI
        generation in production. Resolves GPU worker from Admin Encrypted Vault first,
        falling back to .env. Returns an error message if unavailable, else None.
        """
        if self.is_production:
            gpu_vals: dict = {}
            try:
                from app.services.integrations_vault import resolve_integration_runtime_safe

                gpu_rt = resolve_integration_runtime_safe("runpod_gpu", settings=self)
                if isinstance(gpu_rt.get("values"), dict):
                    gpu_vals = gpu_rt["values"]
            except Exception:
                gpu_vals = {}

            effective_provider = (gpu_vals.get("provider") or self.GPU_PROVIDER or "").strip().lower()
            if self.AI_MOCK_MODE or effective_provider == "mock":
                return (
                    f"{service_name} service unavailable: production cannot run in mock mode. "
                    "Configure GPU Worker in Admin Integrations Vault, verify GPU_PROVIDER, "
                    "set AI_MOCK_MODE=false, and configure RUNPOD_WORKER_URL or GPU_WORKER_URL."
                )
            vault_worker_url = (gpu_vals.get("worker_url") or "").strip().lower()
            configured_worker_url = self.effective_gpu_worker_url.strip().lower()
            worker_url = (
                vault_worker_url
                if vault_worker_url.startswith(("https://", "http://"))
                and "localhost" not in vault_worker_url
                and "127.0.0.1" not in vault_worker_url
                else configured_worker_url
            )
            if not worker_url or "localhost" in worker_url or "127.0.0.1" in worker_url:
                return (
                    f"{service_name} service unavailable: GPU_WORKER_URL / RUNPOD_WORKER_URL is not configured "
                    "in Admin Integrations Vault or .env for a remote GPU inference worker."
                )
        return None


@lru_cache
def get_settings() -> Settings:
    return Settings()
