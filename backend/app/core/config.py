"""Application settings loaded exclusively from environment variables."""

from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    APP_NAME: str = "SimpulWarga - SiagaLawu EWS"
    APP_VERSION: str = "1.0.0"

    # PVMBG MAGMA Open API v2 credentials (Server-Side Only)
    APP_ID: str = ""
    SECRET_KEY: str = ""
    MAGMA_BASE_URL: str = "https://vsi.esdm.go.id/data"

    # Database
    DATABASE_URL: str = "postgresql+asyncpg://simpulwarga:simpulwarga_postgis_2026@postgres:5432/simpulwarga_db"
    DATABASE_SYNC_URL: str = "postgresql+psycopg://simpulwarga:simpulwarga_postgis_2026@postgres:5432/simpulwarga_db"

    # Redis
    REDIS_URL: str = "redis://redis:6379/0"

    # Security & JWT
    JWT_SECRET: str = "dev-insecure-override-via-env"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 720
    ALLOWED_ORIGINS: str = "https://localhost,http://localhost,http://localhost:5173"

    # MQTT
    MQTT_HOST: str = "mosquitto"
    MQTT_PORT: int = 1883
    MQTT_WS_PORT: int = 9001
    MQTT_TOPIC_PREFIX: str = "siagalawu"

    # Bot & Webhook Channels
    TELEGRAM_BOT_TOKEN: str = ""
    WHATSAPP_WEBHOOK_URL: str = ""
    WHATSAPP_WEBHOOK_TOKEN: str = ""

    # Poller intervals (must be >= 3s per MAGMA API rules)
    MAGMA_STATUS_POLL_SECONDS: int = 90
    MAGMA_VAR_POLL_SECONDS: int = 300

    # Target volcano metadata
    TARGET_VOLCANO_NAME: str = "Lawu"
    TARGET_VOLCANO_CODE: str = "LAW"
    LAWU_LAT: float = -7.625
    LAWU_LNG: float = 111.192
    LAWU_ELEVATION_MASL: float = 3265.0

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.ALLOWED_ORIGINS.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
