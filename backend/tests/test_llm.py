from types import SimpleNamespace

import pytest

from app.llm import get_stream_chat, mock_provider, openai_provider


async def collect(stream) -> str:
    return "".join([part async for part in stream])


def test_choix_du_fournisseur(make_settings):
    assert get_stream_chat(make_settings(llm_provider="mock")) is mock_provider.stream_chat
    assert get_stream_chat(make_settings(llm_provider="openai")) is openai_provider.stream_chat


@pytest.mark.anyio
async def test_mock_renvoie_la_reponse_en_plusieurs_morceaux(make_settings):
    parts = [p async for p in mock_provider.stream_chat("system", [], make_settings())]
    assert len(parts) > 1
    assert "".join(parts).strip() == mock_provider.MOCK_ANSWER


class FakeCompletions:
    """Remplace client.chat.completions : enregistre l'appel et renvoie un flux factice."""

    def __init__(self, deltas):
        self.deltas = deltas
        self.kwargs = None

    async def create(self, **kwargs):
        self.kwargs = kwargs

        async def stream():
            for d in self.deltas:
                choices = [] if d is ... else [SimpleNamespace(delta=SimpleNamespace(content=d))]
                yield SimpleNamespace(choices=choices)

        return stream()


@pytest.fixture
def fake_openai(monkeypatch):
    def _install(deltas):
        completions = FakeCompletions(deltas)
        client = SimpleNamespace(chat=SimpleNamespace(completions=completions))
        monkeypatch.setattr(openai_provider, "_client", lambda *args: client)
        return completions

    return _install


@pytest.mark.anyio
async def test_openai_envoie_le_prompt_systeme_puis_l_historique(fake_openai, make_settings):
    completions = fake_openai(["Bon", None, ..., "jour"])  # None et ... : morceaux sans texte, ignorés
    history = [{"role": "user", "content": "Bonjour"}]

    text = await collect(openai_provider.stream_chat("Tu es le bot du CV.", history, make_settings(llm_model="m")))

    assert text == "Bonjour"
    assert completions.kwargs["model"] == "m"
    assert completions.kwargs["stream"] is True
    assert completions.kwargs["messages"] == [
        {"role": "system", "content": "Tu es le bot du CV."},
        {"role": "user", "content": "Bonjour"},
    ]


@pytest.mark.anyio
async def test_openai_n_envoie_la_temperature_que_si_elle_est_configuree(fake_openai, make_settings):
    completions = fake_openai([])
    await collect(openai_provider.stream_chat("s", [], make_settings()))
    assert "temperature" not in completions.kwargs

    await collect(openai_provider.stream_chat("s", [], make_settings(llm_temperature=0)))
    assert completions.kwargs["temperature"] == 0
