"""Enregistrement des questions et réponses du chat, dans des fichiers texte JSONL.

Un fichier par jour (chat-AAAA-MM-JJ.jsonl, date UTC), une ligne JSON par échange :
  {"ts": "...Z", "lang": "fr", "status": "done", "question": "...", "answer": "..."}
Jamais d'IP ni d'identifiant du navigateur. Les fichiers plus vieux que CHAT_LOG_RETENTION_DAYS
sont supprimés (au démarrage puis une fois par jour) : c'est la durée maximale annoncée aux visiteurs.

Budget disque (CHAT_LOG_MAX_MB) : un visiteur anonyme ne doit pas pouvoir remplir le disque du VPS.
Avant chaque écriture, si le budget est dépassé, les fichiers les plus anciens sont supprimés, même s'ils
ont moins de CHAT_LOG_RETENTION_DAYS. Si le fichier du jour remplit à lui seul le budget (attaque en cours),
plus rien n'est écrit jusqu'au lendemain : l'historique des jours précédents n'est pas sacrifié à l'attaque.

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
# json.dumps(ensure_ascii=False) n'échappe que U+0000-U+001F : les contrôles C1 (U+0080-U+009F, dont CSI et OSC),
# DEL et les séparateurs U+2028/U+2029 resteraient bruts et pourraient piloter le terminal de qui lit le fichier.
# Ils n'apparaissent que dans des chaînes JSON : les écrire en \uXXXX garde un JSON valide.
_UNSAFE_CHARS = re.compile("[\u007f-\u009f\u2028\u2029]")
# Jour pour lequel l'avertissement « budget plein » a déjà été écrit (un seul par jour, pas un par requête).
_budget_warned_on: date | None = None


def _escape_unsafe(text: str) -> str:
    return _UNSAFE_CHARS.sub(lambda m: f"\\u{ord(m.group()):04x}", text)


def _make_room(directory: Path, today_file: Path, needed: int, max_bytes: int) -> bool:
    """Supprime les journaux les plus anciens jusqu'à ce que needed octets tiennent dans le budget.

    Renvoie False si même sans eux le fichier du jour ne laisse pas la place : rien n'est alors supprimé.
    """
    files = sorted(
        (p for p in directory.iterdir() if _FILE_NAME.match(p.name)), key=lambda p: p.name
    )  # nom chat-AAAA-MM-JJ : l'ordre alphabétique est l'ordre chronologique
    sizes = {p: p.stat().st_size for p in files}
    total = sum(sizes.values())
    if total + needed <= max_bytes:
        return True
    if sizes.get(today_file, 0) + needed > max_bytes:
        return False
    for path in files:
        if total + needed <= max_bytes:
            break
        if path != today_file:
            path.unlink()
            total -= sizes[path]
    return True


def record_exchange(
    directory: Path,
    *,
    lang: str,
    question: str,
    answer: str,
    status: Status,
    now: datetime | None = None,
    max_bytes: int = 200 * 1024 * 1024,
) -> None:
    global _budget_warned_on
    now = now or datetime.now(UTC)
    entry = {
        "ts": now.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "lang": lang,
        "status": status,
        "question": question,
        "answer": answer,
    }
    line = _escape_unsafe(json.dumps(entry, ensure_ascii=False)) + "\n"
    try:
        directory.mkdir(parents=True, exist_ok=True)
        today_file = directory / f"chat-{now.date().isoformat()}.jsonl"
        if not _make_room(directory, today_file, len(line.encode("utf-8")), max_bytes):
            if _budget_warned_on != now.date():
                _budget_warned_on = now.date()
                logger.warning("Budget disque des journaux du chat atteint : plus d'enregistrement aujourd'hui.")
            return
        with open(today_file, "a", encoding="utf-8") as f:
            f.write(line)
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
