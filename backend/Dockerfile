# Image du backend FastAPI. Construite par docker-compose.yml (contexte : backend/).
FROM python:3.12-slim

# uv, à la même version qu'en local, pour installer exactement les versions de uv.lock.
COPY --from=ghcr.io/astral-sh/uv:0.7.2 /uv /bin/uv

WORKDIR /app
ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    PYTHONUNBUFFERED=1

# Dépendances d'abord : cette couche reste en cache tant que pyproject.toml et uv.lock ne changent pas.
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev

COPY app ./app

# Le CV est monté par Docker Compose en lecture seule, il n'est jamais copié dans l'image.
ENV PATH="/app/.venv/bin:$PATH" \
    CONTENT_DIR=/content

# Pas de root dans le conteneur.
RUN useradd --system --no-create-home appuser
USER appuser

EXPOSE 8000
# Un seul worker, volontairement : le sémaphore LLM_MAX_CONCURRENCY est propre à chaque processus.
# Tout est async, un worker suffit pour ce trafic.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1", "--no-server-header"]
