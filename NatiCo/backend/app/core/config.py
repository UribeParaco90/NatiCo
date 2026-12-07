"""Configuración de NatiCo (variables de entorno / .env)."""
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    DATABASE_URL: str
    JWT_SECRET_KEY: str = "cambia-esta-clave"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 720
    CORS_ORIGINS: str = "http://localhost:5173"

    # SuperAdmin inicial (opcional)
    SUPERADMIN_USERNAME: str | None = None
    SUPERADMIN_PASSWORD: str | None = None
    SUPERADMIN_FULL_NAME: str = "Programador NatiCo"
    SUPERADMIN_EMAIL: str = "superadmin@natico.app"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def cors_list(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.CORS_ORIGINS.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
