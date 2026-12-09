import pytest

from app.config import Settings


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
def make_settings():
    """Settings de test : n'ouvre jamais le vrai .env (pas de clé réelle dans les tests)."""

    def _make(**overrides) -> Settings:
        return Settings(_env_file=None, **{"mock_delay_s": 0, **overrides})

    return _make
