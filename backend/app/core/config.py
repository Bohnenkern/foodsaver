"""
Application configuration using Pydantic BaseSettings.
All values are read from environment variables or the .env file.
"""

from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # ── Application ──────────────────────────────────────────────────────────
    APP_NAME: str = "FoodSaver API"
    APP_ENV: str = "development"  # development | production
    DEBUG: bool = True

    # ── OpenAI ───────────────────────────────────────────────────────────────
    OPENAI_API_KEY: str = ""
    OPENAI_DEFAULT_MODEL: str = "gpt-4o"
    OPENAI_VISION_MODEL: str = "gpt-4o"

    # ── Deepgram (Speech-to-Text) ─────────────────────────────────────────────
    DEEPGRAM_API_KEY: str = ""
    DEEPGRAM_STT_MODEL: str = "nova-2"

    # ── Cartesia (Text-to-Speech) ─────────────────────────────────────────────
    CARTESIA_API_KEY: str = ""
    CARTESIA_VOICE_ID: str = "a0e99841-438c-4a64-b679-ae501e7d6091"  # set in .env
    CARTESIA_TTS_MODEL: str = "sonic-2"

    # ── Database ─────────────────────────────────────────────────────────────
    DATABASE_URL: str = "sqlite:////data/foodsaver.db"

    # ── Auth ─────────────────────────────────────────────────────────────────
    JWT_SECRET_KEY: str
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # ── CORS ─────────────────────────────────────────────────────────────────
    # Comma-separated list of allowed origins
    ALLOWED_ORIGINS: str = "http://localhost:5173,http://localhost:80,http://localhost"

    @property
    def allowed_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.ALLOWED_ORIGINS.split(",")]

    # ── Google OAuth ──────────────────────────────────────────────────────────
    # OAuth 2.0 Client ID from Google Cloud Console
    GOOGLE_CLIENT_ID: str = ""

    # ── JWT (internal session tokens) ────────────────────────────────────────
    # Generate with: openssl rand -hex 32
    JWT_SECRET_KEY: str = "change-me-in-production-use-openssl-rand-hex-32"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 60

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings (singleton)."""
    return Settings()
