"""Application settings loaded from environment variables."""

import secrets

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration. Set real values via environment or .env."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    APP_NAME: str = "Customer Feedback QR Survey"
    # "development" allows random fallback secrets; anything else requires real ones.
    ENVIRONMENT: str = "development"
    DATABASE_URL: str = "postgresql://user:password@localhost:5432/feedback_survey"
    # Random per-process fallback for local dev only; set SECRET_KEY in real environments.
    SECRET_KEY: str = Field(default_factory=lambda: secrets.token_urlsafe(32))
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    IP_HASH_SALT: str = Field(default_factory=lambda: secrets.token_urlsafe(16))
    FRONTEND_URL: str = "http://localhost:5173"
    # Only enable behind a trusted reverse proxy; otherwise X-Forwarded-For can be spoofed.
    TRUST_PROXY_HEADERS: bool = False
    CORS_ORIGINS: list[str] = []

    @model_validator(mode="after")
    def _require_real_secrets_outside_dev(self) -> "Settings":
        """Fail fast outside development: random per-process secrets break multi-worker setups."""
        if self.ENVIRONMENT.lower() in ("development", "dev", "test"):
            return self
        placeholders = {"", "change-me", "your-secret-key", "your-secret-key-change-in-production"}
        if self.SECRET_KEY in placeholders or len(self.SECRET_KEY) < 32:
            raise ValueError(
                "SECRET_KEY must be set to a random value of at least 32 characters "
                '(generate one with: python -c "import secrets; print(secrets.token_urlsafe(48))")'
            )
        if self.IP_HASH_SALT in placeholders:
            raise ValueError("IP_HASH_SALT must be set to a random value")
        return self

    @property
    def allowed_origins(self) -> list[str]:
        """CORS origins: FRONTEND_URL plus any extra CORS_ORIGINS."""
        origins = [self.FRONTEND_URL.rstrip("/"), *self.CORS_ORIGINS]
        return list(dict.fromkeys(origins))


settings = Settings()
