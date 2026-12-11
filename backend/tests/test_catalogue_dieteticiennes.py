"""Dietitians manage meals and foods too: they add them under their name, and may change or delete
only what they created. Administrators keep every right."""

from tests.test_aliments import NOUVEL_ALIMENT
from tests.test_plats import NOUVEAU_PLAT

AUTRE_PLAT = {**NOUVEAU_PLAT, "nom": "Bol test de Rim"}


def test_un_plat_cree_par_une_dieteticienne_porte_son_nom(client, catalogue, nutritionniste):
    reponse = client.post("/api/plats", json=NOUVEAU_PLAT, headers=nutritionniste)
    assert reponse.status_code == 201
    plat = reponse.json()
    assert plat["auteur"]["prenom"] == "T" and plat["auteur"]["nom"] == "Test"
    # Shown on the public meal page, which reads the meal by its slug without a token.
    assert client.get(f"/api/plats/par-slug/{plat['slug']}").json()["auteur"]["id"] == plat["auteur"]["id"]
    # The house catalogue has no author.
    assert client.get("/api/plats/8").json()["auteur"] is None


def test_un_plat_cree_par_l_admin_n_a_pas_d_auteur(client, catalogue, admin):
    assert client.post("/api/plats", json=NOUVEAU_PLAT, headers=admin).json()["auteur"] is None


def test_la_dieteticienne_gere_seulement_ses_plats(client, catalogue, nutritionniste, autre_nutritionniste):
    sien = client.post("/api/plats", json=NOUVEAU_PLAT, headers=nutritionniste).json()
    modifie = {**NOUVEAU_PLAT, "prix": 13.5}
    assert client.put(f"/api/plats/{sien['id']}", json=modifie, headers=nutritionniste).status_code == 200

    # A house meal, and another dietitian's meal: refused, with a message naming the meal.
    refus = client.put("/api/plats/8", json=modifie, headers=nutritionniste)
    assert refus.status_code == 403 and "seul un administrateur" in refus.json()["detail"]
    assert client.delete("/api/plats/8", headers=nutritionniste).status_code == 403
    assert client.put(f"/api/plats/{sien['id']}", json=modifie, headers=autre_nutritionniste).status_code == 403
    assert client.delete(f"/api/plats/{sien['id']}", headers=autre_nutritionniste).status_code == 403

    assert client.delete(f"/api/plats/{sien['id']}", headers=nutritionniste).status_code == 204


def test_l_admin_gere_les_plats_des_dieteticiennes_et_garde_l_auteur(client, catalogue, admin, nutritionniste):
    sien = client.post("/api/plats", json=NOUVEAU_PLAT, headers=nutritionniste).json()
    modifie = client.put(f"/api/plats/{sien['id']}", json={**NOUVEAU_PLAT, "prix": 14}, headers=admin).json()
    assert modifie["auteur"] == sien["auteur"]
    assert client.delete(f"/api/plats/{sien['id']}", headers=admin).status_code == 204


def test_un_client_ne_peut_pas_ajouter_de_plat(client, catalogue, cliente):
    reponse = client.post("/api/plats", json=NOUVEAU_PLAT, headers=cliente)
    assert reponse.status_code == 403 and "diététiciennes" in reponse.json()["detail"]


def test_aliments_de_la_dieteticienne(client, catalogue, nutritionniste, autre_nutritionniste):
    reponse = client.post("/api/aliments", json=NOUVEL_ALIMENT, headers=nutritionniste)
    assert reponse.status_code == 201 and reponse.json()["auteur"]["nom"] == "Test"
    plus = {**NOUVEL_ALIMENT, "pour100g": {**NOUVEL_ALIMENT["pour100g"], "macros": {
        **NOUVEL_ALIMENT["pour100g"]["macros"], "calories": 120}}}
    assert client.put("/api/aliments/lentilles-corail-cuites", json=plus, headers=nutritionniste).status_code == 200
    assert client.put("/api/aliments/lentilles-corail-cuites", json=plus, headers=autre_nutritionniste).status_code == 403
    # A base food (no author) stays with the administrators.
    assert client.delete("/api/aliments/ail", headers=nutritionniste).status_code == 403
    assert client.delete("/api/aliments/lentilles-corail-cuites", headers=autre_nutritionniste).status_code == 403
    assert client.delete("/api/aliments/lentilles-corail-cuites", headers=nutritionniste).status_code == 204


def test_son_aliment_utilise_par_le_plat_d_une_autre_ne_change_plus(
    client, catalogue, nutritionniste, autre_nutritionniste, admin
):
    """Changing a food recalculates every meal that uses it: a dietitian may not alter, through her
    food, the values of a meal she didn't create."""
    client.post("/api/aliments", json=NOUVEL_ALIMENT, headers=nutritionniste)
    lentilles = {"aliment_id": "lentilles-corail-cuites", "nom": "Lentilles corail", "grammes": 100}
    client.post("/api/plats", json={**NOUVEAU_PLAT, "ingredients": [*NOUVEAU_PLAT["ingredients"], lentilles]},
                headers=nutritionniste)
    assert client.put("/api/aliments/lentilles-corail-cuites", json=NOUVEL_ALIMENT, headers=nutritionniste).status_code == 200

    client.post("/api/plats", json={**AUTRE_PLAT, "ingredients": [*AUTRE_PLAT["ingredients"], lentilles]},
                headers=autre_nutritionniste)
    refus = client.put("/api/aliments/lentilles-corail-cuites", json=NOUVEL_ALIMENT, headers=nutritionniste)
    assert refus.status_code == 403 and "« Bol test de Rim »" in refus.json()["detail"]
    # The administrator still can.
    assert client.put("/api/aliments/lentilles-corail-cuites", json=NOUVEL_ALIMENT, headers=admin).status_code == 200
