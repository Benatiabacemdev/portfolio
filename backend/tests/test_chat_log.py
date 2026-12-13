import json
import logging
from datetime import UTC, date, datetime

from app import chat_log
from app.chat_log import purge_old_logs, record_exchange

NOW = datetime(2026, 12, 12, 14, 3, 11, tzinfo=UTC)


def read_lines(path):
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines()]


def test_un_echange_est_ecrit_sur_une_ligne_json(tmp_path):
    record_exchange(tmp_path, lang="fr", question="Quelles certifications ?", answer="PL-900\net AZ-900", status="done", now=NOW)

    assert read_lines(tmp_path / "chat-2026-12-12.jsonl") == [
        {
            "ts": "2026-12-12T14:03:11Z",
            "lang": "fr",
            "status": "done",
            "question": "Quelles certifications ?",
            "answer": "PL-900\net AZ-900",
        }
    ]


def test_les_accents_restent_lisibles_dans_le_fichier(tmp_path):
    record_exchange(tmp_path, lang="fr", question="Expérience ?", answer="Déjà", status="done", now=NOW)
    assert "Expérience" in (tmp_path / "chat-2026-12-12.jsonl").read_text(encoding="utf-8")


def test_un_fichier_par_jour(tmp_path):
    record_exchange(tmp_path, lang="fr", question="q1", answer="r1", status="done", now=NOW)
    record_exchange(tmp_path, lang="fr", question="q2", answer="r2", status="done", now=NOW)
    record_exchange(tmp_path, lang="fr", question="q3", answer="r3", status="done", now=NOW.replace(day=13))

    assert [e["question"] for e in read_lines(tmp_path / "chat-2026-12-12.jsonl")] == ["q1", "q2"]
    assert [e["question"] for e in read_lines(tmp_path / "chat-2026-12-13.jsonl")] == ["q3"]


def test_le_dossier_est_cree_s_il_manque(tmp_path):
    directory = tmp_path / "data" / "chat-logs"
    record_exchange(directory, lang="fr", question="q", answer="r", status="done", now=NOW)
    assert (directory / "chat-2026-12-12.jsonl").exists()


def test_un_echec_d_ecriture_ne_leve_pas_d_erreur_et_ne_journalise_pas_la_question(tmp_path, caplog):
    blocking_file = tmp_path / "pas-un-dossier"
    blocking_file.write_text("")

    with caplog.at_level(logging.ERROR):
        record_exchange(blocking_file, lang="fr", question="Question privée", answer="r", status="done", now=NOW)

    assert "Question privée" not in caplog.text
    assert "enregistrement" in caplog.text.lower()


def test_la_purge_supprime_seulement_les_fichiers_trop_vieux(tmp_path):
    for name in ["chat-2026-09-12.jsonl", "chat-2026-09-13.jsonl", "chat-2026-12-12.jsonl", "notes.txt", "chat-abc.jsonl"]:
        (tmp_path / name).write_text("")

    # 90 jours avant le 2026-12-12 : le 2026-09-13. Ce jour-là est encore gardé, la veille est supprimée.
    purge_old_logs(tmp_path, retention_days=90, today=date(2026, 12, 12))

    assert sorted(p.name for p in tmp_path.iterdir()) == [
        "chat-2026-09-13.jsonl",
        "chat-2026-12-12.jsonl",
        "chat-abc.jsonl",
        "notes.txt",
    ]


def test_la_purge_accepte_un_dossier_absent(tmp_path):
    purge_old_logs(tmp_path / "absent", retention_days=90, today=date(2026, 12, 12))


def test_le_demarrage_du_serveur_purge_les_vieux_journaux(tmp_path, make_settings, monkeypatch):
    from fastapi.testclient import TestClient

    from app import main

    content = tmp_path / "content"
    content.mkdir()
    (content / "cv.fr.md").write_text("# CV", encoding="utf-8")
    logs = tmp_path / "chat-logs"
    logs.mkdir()
    (logs / "chat-2020-01-01.jsonl").write_text("")
    today = logs / f"chat-{datetime.now(UTC).date().isoformat()}.jsonl"
    today.write_text("")
    monkeypatch.setattr(main, "get_settings", lambda: make_settings(content_dir=content, chat_log_dir=logs))

    with TestClient(main.app):
        pass

    assert [p.name for p in logs.iterdir()] == [today.name]


def test_les_caracteres_de_controle_c1_sont_echappes(tmp_path):
    # U+009B (CSI) ou U+009D (OSC) écrits tels quels peuvent piloter le terminal de qui lit le fichier avec cat.
    record_exchange(tmp_path, lang="fr", question="a\u009b31mb\u0085c d\u007fé", answer="r", status="done", now=NOW)

    raw = (tmp_path / "chat-2026-12-12.jsonl").read_text(encoding="utf-8")
    assert not any(c in raw for c in "\u009b\u0085 \u007f")
    assert "é" in raw
    assert read_lines(tmp_path / "chat-2026-12-12.jsonl")[0]["question"] == "a\u009b31mb\u0085c d\u007fé"


def test_au_dela_du_budget_les_plus_vieux_fichiers_sont_supprimes(tmp_path):
    # 2 × 480 octets + la nouvelle ligne (≈ 95 octets) dépassent 1000 : le plus vieux doit partir, pas l'autre.
    (tmp_path / "chat-2026-12-01.jsonl").write_text("x" * 480)
    (tmp_path / "chat-2026-12-05.jsonl").write_text("x" * 480)
    (tmp_path / "notes.txt").write_text("x" * 5000)  # hors du compte : seuls les journaux du chat sont gérés

    record_exchange(tmp_path, lang="fr", question="q", answer="r", status="done", now=NOW, max_bytes=1000)

    assert sorted(p.name for p in tmp_path.iterdir()) == ["chat-2026-12-05.jsonl", "chat-2026-12-12.jsonl", "notes.txt"]
    assert read_lines(tmp_path / "chat-2026-12-12.jsonl")[0]["question"] == "q"


def test_le_fichier_du_jour_plein_bloque_l_ecriture_sans_effacer_le_reste(tmp_path, caplog, monkeypatch):
    monkeypatch.setattr(chat_log, "_budget_warned_on", None)
    (tmp_path / "chat-2026-12-01.jsonl").write_text("x" * 100)
    today = tmp_path / "chat-2026-12-12.jsonl"
    today.write_text("x" * 990)

    with caplog.at_level(logging.WARNING):
        for _ in range(3):
            record_exchange(tmp_path, lang="fr", question="Question privée", answer="r", status="done", now=NOW, max_bytes=1000)

    # Effacer l'historique ne libérerait pas assez de place : on n'écrit plus jusqu'au lendemain.
    assert today.read_text() == "x" * 990
    assert (tmp_path / "chat-2026-12-01.jsonl").exists()
    assert "Question privée" not in caplog.text
    assert caplog.text.lower().count("budget") == 1  # un seul avertissement par jour, pas un par requête

    record_exchange(tmp_path, lang="fr", question="q", answer="r", status="done", now=NOW.replace(day=13), max_bytes=1000)
    assert (tmp_path / "chat-2026-12-13.jsonl").exists()
