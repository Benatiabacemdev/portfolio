import asyncio

import pytest

from app.guards import guarded_stream


async def collect(stream) -> list[str]:
    return [part async for part in stream]


@pytest.mark.anyio
async def test_le_semaphore_limite_les_appels_simultanes(make_settings):
    settings = make_settings(llm_timeout_s=5)
    semaphore = asyncio.Semaphore(2)
    running = 0
    peak = 0

    async def stream_chat(system, messages, settings):
        nonlocal running, peak
        running += 1
        peak = max(peak, running)
        await asyncio.sleep(0.02)
        running -= 1
        yield "ok"

    results = await asyncio.gather(
        *(collect(guarded_stream(stream_chat, "s", [], settings, semaphore)) for _ in range(6))
    )
    assert results == [["ok"]] * 6  # tous servis, à tour de rôle
    assert peak == 2


@pytest.mark.anyio
async def test_le_delai_global_coupe_un_flux_trop_long(make_settings):
    settings = make_settings(llm_timeout_s=0.1)
    semaphore = asyncio.Semaphore(1)

    async def endless_stream_chat(system, messages, settings):
        while True:  # chaque morceau arrive vite, mais la réponse ne finit jamais
            await asyncio.sleep(0.01)
            yield "x"

    with pytest.raises(TimeoutError):
        await collect(guarded_stream(endless_stream_chat, "s", [], settings, semaphore))
    assert not semaphore.locked()  # la place est rendue malgré l'erreur


@pytest.mark.anyio
async def test_l_attente_du_semaphore_compte_dans_le_delai(make_settings):
    settings = make_settings(llm_timeout_s=0.05)
    semaphore = asyncio.Semaphore(1)
    await semaphore.acquire()  # place déjà prise par un autre visiteur

    async def stream_chat(system, messages, settings):
        yield "jamais appelé"

    with pytest.raises(TimeoutError):
        await collect(guarded_stream(stream_chat, "s", [], settings, semaphore))


@pytest.mark.anyio
async def test_un_visiteur_qui_part_libere_sa_place_et_ferme_le_flux(make_settings):
    semaphore = asyncio.Semaphore(1)
    closed = False

    async def stream_chat(system, messages, settings):
        nonlocal closed
        try:
            yield "a"
            yield "b"
        finally:
            closed = True

    stream = guarded_stream(stream_chat, "s", [], make_settings(), semaphore)
    assert await anext(stream) == "a"
    await stream.aclose()  # ce que fait Starlette quand le navigateur se déconnecte
    assert closed
    assert not semaphore.locked()
