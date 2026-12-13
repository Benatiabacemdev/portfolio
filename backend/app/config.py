"""Configuration lue dans les variables d'environnement.

En local, elles viennent du fichier .env à la racine du dépôt (le même que Docker Compose lira).
En production, Docker Compose les injecte directement : le fichier peut être absent.
"""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[2]
ENV_FILE = REPO_ROOT / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ENV_FILE, extra="ignore")

    # Langues servies par le chat : un fichier content/cv.<lang>.md par langue (miroir de enabledLocales du front).
    enabled_langs: list[str] = ["fr"]
    # En local : content/ du dépôt. Dans Docker : le dossier monté en lecture seule.
    content_dir: Path = REPO_ROOT / "content"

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
    # Développement seulement (next dev sur un autre port). Vide en production : Nginx sert site et API sur la même origine.
    cors_origins: list[str] = []

    # Enregistrement des questions et réponses (app/chat_log.py). Désactivé par défaut : à activer en production,
    # avec la mention affichée sur la page du chat. Dans Docker : le volume chat-logs.
    chat_log_enabled: bool = False
    chat_log_dir: Path = REPO_ROOT / "data" / "chat-logs"
    # Durée maximale : les plus anciens partent plus tôt si le budget disque est atteint (app/chat_log.py).
    chat_log_retention_days: int = 30
    chat_log_max_mb: int = 200


@lru_cache
def get_settings() -> Settings:
    return Settings()
