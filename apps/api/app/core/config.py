from functools import lru_cache
from typing import List, Optional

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
            env_file=".env",
            env_file_encoding="utf-8",
            extra="ignore",
        )
    else:
        class Config:
            env_file = ".env"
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

    PYTHON_DATABASE_URL: str = ""
    DATABASE_URL: str = (
        "postgresql+psycopg://khmusic:khmusic_dev_password@localhost:5432/khmusic_db"
    )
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

    # Dedicated ACE-Step 1.5 API service; separate from the RVC/Demucs GPU worker.
    ACE_STEP_API_URL: str = ""
    ACE_STEP_API_KEY: str = ""
    ACE_STEP_MODEL_ID: str = "acestep-v15-turbo"
    ACE_STEP_THINKING: bool = True
    ACE_STEP_POLL_INTERVAL_SECONDS: int = 3
    ACE_STEP_GENERATION_TIMEOUT_SECONDS: int = 840

    @property
    def effective_database_url(self) -> str:
        """Return canonical Python SQLAlchemy DB URL, rejecting Java JDBC URLs."""
        url = (self.PYTHON_DATABASE_URL or self.DATABASE_URL or "").strip()
        if url.lower().startswith("jdbc:"):
            raise ValueError(
                "Invalid PYTHON_DATABASE_URL / DATABASE_URL: Java JDBC URL ('jdbc:...') "
                "cannot be used by Python SQLAlchemy. Use 'postgresql+psycopg://...'."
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
            errors.append("PYTHON_DATABASE_URL (or DATABASE_URL) must point to a remote Neon PostgreSQL host in production.")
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
            if not self.R2_ACCOUNT_ID or not self.R2_ACCESS_KEY_ID or not self.R2_SECRET_ACCESS_KEY:
                errors.append("R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, and R2_SECRET_ACCESS_KEY are required when STORAGE_BACKEND=r2.")
            if not self.R2_ENDPOINT_URL.startswith("https://"):
                errors.append("R2_ENDPOINT_URL must start with https:// when STORAGE_BACKEND=r2.")
        ace_step_url = self.ACE_STEP_API_URL.strip()
        if (
            not ace_step_url.startswith("https://")
            or "localhost" in ace_step_url.lower()
            or "example.com" in ace_step_url.lower()
            or "__SET_" in ace_step_url
        ):
            errors.append("ACE_STEP_API_URL must be a configured private or public HTTPS endpoint in production.")
        ace_step_key = self.ACE_STEP_API_KEY or ""
        if (
            len(ace_step_key) < 24
            or "__SET_" in ace_step_key
            or "change_me" in ace_step_key.lower()
        ):
            errors.append("ACE_STEP_API_KEY must be a strong configured secret (>= 24 characters) in production.")
        if not self.ACE_STEP_MODEL_ID.strip():
            errors.append("ACE_STEP_MODEL_ID must not be empty in production.")

        worker_url = self.effective_gpu_worker_url.lower()
        is_vast = self.GPU_PROVIDER == "vast_ai"
        if is_vast:
            if (not worker_url or "localhost" in worker_url or "127.0.0.1" in worker_url) and not (
                self.VAST_API_KEY and self.VAST_INSTANCE_ID
            ):
                errors.append("GPU_WORKER_URL or (VAST_API_KEY + VAST_INSTANCE_ID) must be configured in production.")
        elif not worker_url.startswith("https://") or "localhost" in worker_url:
            errors.append("GPU_WORKER_URL (or RUNPOD_WORKER_URL) must be a remote https:// endpoint in production.")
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
        generation in production. Returns an error message if unavailable, else None.
        """
        if self.is_production:
            if self.AI_MOCK_MODE or self.GPU_PROVIDER == "mock":
                return (
                    f"{service_name} service unavailable: production cannot run in mock mode. "
                    "Configure GPU_PROVIDER=runpod_pod, AI_MOCK_MODE=false, and RUNPOD_WORKER_URL."
                )
            worker_url = self.effective_gpu_worker_url.lower()
            if not worker_url or "localhost" in worker_url or "127.0.0.1" in worker_url:
                return (
                    f"{service_name} service unavailable: GPU_WORKER_URL (or RUNPOD_WORKER_URL) is not configured "
                    "for a remote GPU inference worker."
                )
        return None


@lru_cache
def get_settings() -> Settings:
    return Settings()
