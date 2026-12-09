import pytest

from app.prompt import INSTRUCTIONS, build_system_prompt, load_system_prompts

CV = "# Jane Doe\n\nExperte SharePoint.\n<!-- À ENRICHIR :\nnote sur\nplusieurs lignes -->\n- Compétence : Power Automate\n"


def test_le_cv_est_en_tete_puis_les_consignes():
    prompt = build_system_prompt(CV, "fr")
    assert prompt.startswith("<cv>\n# Jane Doe")
    assert prompt.endswith(INSTRUCTIONS["fr"])
    assert "Power Automate" in prompt


def test_les_notes_de_redaction_ne_partent_pas_au_llm():
    prompt = build_system_prompt(CV, "fr")
    assert "<!--" not in prompt
    assert "ENRICHIR" not in prompt


def test_chargement_des_langues_actives(tmp_path, make_settings):
    (tmp_path / "cv.fr.md").write_text(CV, encoding="utf-8")
    prompts = load_system_prompts(make_settings(content_dir=tmp_path, enabled_langs=["fr"]))
    assert list(prompts) == ["fr"]
    assert "Experte SharePoint" in prompts["fr"]


def test_cv_manquant_empeche_le_demarrage(tmp_path, make_settings):
    with pytest.raises(RuntimeError, match="CV introuvable"):
        load_system_prompts(make_settings(content_dir=tmp_path, enabled_langs=["fr"]))


def test_langue_sans_consignes_empeche_le_demarrage(tmp_path, make_settings):
    (tmp_path / "cv.de.md").write_text(CV, encoding="utf-8")
    with pytest.raises(RuntimeError, match="Aucune consigne"):
        load_system_prompts(make_settings(content_dir=tmp_path, enabled_langs=["de"]))


def test_le_vrai_cv_se_charge_au_demarrage():
    """Avec le vrai content/cv.fr.md. Ignoré sur une machine qui n'a pas les données perso."""
    from fastapi.testclient import TestClient

    from app.config import get_settings
    from app.main import app

    if not (get_settings().content_dir / "cv.fr.md").is_file():
        pytest.skip("content/cv.fr.md absent")
    with TestClient(app) as client:
        prompts = client.app.state.system_prompts
    assert set(prompts) == {"fr"}
    assert "<!--" not in prompts["fr"]
