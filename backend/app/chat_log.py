"""Enregistrement des questions et réponses du chat, dans des fichiers texte JSONL.

Un fichier par jour (chat-AAAA-MM-JJ.jsonl, date UTC), une ligne JSON par échange :
  {"ts": "...Z", "lang": "fr", "status": "done", "question": "...", "answer": "..."}
Jamais d'IP ni d'identifiant du navigateur. Les fichiers plus vieux que CHAT_LOG_RETENTION_DAYS
sont supprimés (au démarrage puis une fois par jour) : c'est la durée annoncée aux visiteurs.

Écriture synchrone, volontairement : une ligne de quelques Ko prend une fraction de milliseconde,
et un seul worker uvicorn écrit, donc deux lignes ne peuvent pas se mélanger.
Un échec d'écriture est journalisé (type d'erreur seulement) et n'empêche jamais la réponse.
"""

import asyncio
import json
import logging
import re
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from typing import Literal

logger = logging.getLogger(__name__)

Status = Literal["done", "error", "interrupted"]
_FILE_NAME = re.compile(r"^chat-(\d{4}-\d{2}-\d{2})\.jsonl$")
_PURGE_INTERVAL_S = 24 * 3600


def record_exchange(
    directory: Path, *, lang: str, question: str, answer: str, status: Status, now: datetime | None = None
) -> None:
    now = now or datetime.now(UTC)
    entry = {
        "ts": now.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "lang": lang,
        "status": status,
        "question": question,
        "answer": answer,
    }
    try:
        directory.mkdir(parents=True, exist_ok=True)
        with open(directory / f"chat-{now.date().isoformat()}.jsonl", "a", encoding="utf-8") as f:
            f.write(json.dumps(entry, ensure_ascii=False) + "\n")
    except OSError as exc:
        logger.error("Échec de l'enregistrement de l'échange : %s", type(exc).__name__)


def purge_old_logs(directory: Path, retention_days: int, today: date | None = None) -> None:
    """Supprime les fichiers chat-AAAA-MM-JJ.jsonl antérieurs à today - retention_days."""
    oldest_kept = (today or datetime.now(UTC).date()) - timedelta(days=retention_days)
    if not directory.is_dir():
        return
    for path in directory.iterdir():
        match = _FILE_NAME.match(path.name)
        if not match:
            continue
        try:
            if date.fromisoformat(match.group(1)) < oldest_kept:
                path.unlink()
        except (ValueError, OSError) as exc:
            logger.error("Échec de la purge d'un journal du chat : %s", type(exc).__name__)


async def purge_daily(directory: Path, retention_days: int) -> None:
    """Tâche de fond lancée au démarrage (après une première purge immédiate) : une purge toutes les 24 h."""
    while True:
        await asyncio.sleep(_PURGE_INTERVAL_S)
        purge_old_logs(directory, retention_days)
