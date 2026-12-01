"""Core application configuration loaded from environment variables."""

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BACKEND_DIR / "data"
ARTIFACTS_DIR = BACKEND_DIR / "artifacts"


class Settings(BaseSettings):
    """Application settings with safe defaults and .env overrides."""

    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "VayuNetra"
    APP_ENV: str = "development"
    DEBUG: bool = True
    HOST: str = "0.0.0.0"
    PORT: int = 8000

    DATABASE_URL: str = f"sqlite:///{(BACKEND_DIR / 'vayunethra.db').as_posix()}"

    DEFAULT_LATITUDE: float = 16.35
    DEFAULT_LONGITUDE: float = 81.05
    DEFAULT_LOCATION_NAME: str = "Gudlavalleru Centre, Andhra Pradesh, India"

    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    CORS_ORIGIN_REGEX: str = ""

    OPENAQ_API_KEY: str = ""
    OPENAQ_BASE_URL: str = "https://api.openaq.org/v3"
    OPEN_METEO_BASE_URL: str = "https://api.open-meteo.com/v1"
    NASA_POWER_BASE_URL: str = "https://power.larc.nasa.gov/api/temporal/hourly/point"
    OSRM_BASE_URL: str = "https://router.project-osrm.org"

    EXTERNAL_API_TIMEOUT_SECONDS: int = 12
    CACHE_TTL_SECONDS: int = 600

    CONFORMAL_COVERAGE_LEVEL: float = 0.90
    MIN_LSTM_SAMPLES: int = 1000
    ALLOW_SYNTHETIC_FALLBACK: bool = True

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
