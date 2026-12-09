"""Configuration lue dans les variables d'environnement.

En local, elles viennent du fichier .env à la racine du dépôt (le même que Docker Compose lira).
En production, Docker Compose les injecte directement : le fichier peut être absent.
"""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict

ENV_FILE = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ENV_FILE, extra="ignore")

    llm_provider: Literal["openai", "mock"] = "mock"
    openai_api_key: str = ""
    llm_model: str = "gpt-4o-mini"
    llm_temperature: float | None = None  # None = valeur par défaut du modèle (certains refusent toute autre valeur)
    llm_max_output_tokens: int = 800
    llm_timeout_s: float = 30
    llm_max_retries: int = 2
    llm_max_concurrency: int = 20
    mock_delay_s: float = 3
    max_message_chars: int = 1000
    max_history_turns: int = 10


@lru_cache
def get_settings() -> Settings:
    return Settings()
