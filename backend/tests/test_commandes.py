"""/api/commandes: CRUD, business rules checked by the server, statuses, ownership."""

from datetime import date

import pytest

from app.services.commandes import prochain_lundi


@pytest.fixture
def plats(client, catalogue):
    """A few real meals of the catalogue picked for the rules being tested."""
    tous = client.get("/api/plats").json()

    def trouver(condition):
        return next(p for p in tous if condition(p))

    return {
        "dejeuner": trouver(lambda p: "grossesse" in p["regimes"] and "dejeuner" in p["creneaux"] and "poisson" not in p["allergenes"]),
        "diner": trouver(lambda p: "grossesse" in p["regimes"] and "diner" in p["creneaux"] and "dejeuner" not in p["creneaux"]),
        "poisson": trouver(lambda p: "grossesse" in p["regimes"] and "poisson" in p["allergenes"]),
        "pas_grossesse": trouver(lambda p: "grossesse" not in p["regimes"]),
    }


def semaine(plats, **champs) -> dict:
    corps = {
        "regime_id": "grossesse",
        "budget": 200,
        "allergenes_exclus": [],
        "lignes": [
            {"jour": 0, "creneau": "dejeuner", "plat_id": plats["dejeuner"]["id"]},
            {"jour": 0, "creneau": "dejeuner", "plat_id": plats["dejeuner"]["id"]},  # same meal twice → quantity 2
            {"jour": 2, "creneau": "diner", "plat_id": plats["diner"]["id"]},
        ],
    }
    return corps | champs


def test_prochain_lundi():
    assert prochain_lundi(date(2026, 12, 9)) == date(2026, 12, 14)  # Wednesday → next Monday
    assert prochain_lundi(date(2026, 12, 14)) == date(2026, 12, 21)  # Monday → the Monday after


def test_creer_une_commande(client, cliente, plats):
    reponse = client.post("/api/commandes", json=semaine(plats), headers=cliente)
    assert reponse.status_code == 201
    commande = reponse.json()
    assert commande["statut"] == "validee"
    assert commande["semaine_du"] == prochain_lundi().isoformat()
    assert [(l["jour"], l["quantite"]) for l in commande["lignes"]] == [(0, 2), (2, 1)]
    attendu = round(2 * plats["dejeuner"]["prix"] + plats["diner"]["prix"], 3)
    assert commande["total"] == attendu  # calculated by the server from the catalogue
    assert commande["lignes"][0]["nom_plat"] == plats["dejeuner"]["nom"]


def test_connexion_requise(client, plats):
    assert client.post("/api/commandes", json=semaine(plats)).status_code == 401
    assert client.get("/api/commandes").status_code == 401


def test_toutes_les_regles_sont_signalees(client, cliente, plats):
    corps = semaine(
        plats,
        budget=20,
        allergenes_exclus=["poisson"],
        lignes=[
            {"jour": 0, "creneau": "dejeuner", "plat_id": plats["dejeuner"]["id"], "quantite": 3},  # over 20 DT
            {"jour": 1, "creneau": plats["poisson"]["creneaux"][0], "plat_id": plats["poisson"]["id"]},  # allergen
            {"jour": 2, "creneau": plats["pas_grossesse"]["creneaux"][0], "plat_id": plats["pas_grossesse"]["id"]},
            {"jour": 3, "creneau": "dejeuner", "plat_id": plats["diner"]["id"]},  # not served at lunch
            {"jour": 4, "creneau": "dejeuner", "plat_id": 999},  # doesn't exist
        ],
    )
    reponse = client.post("/api/commandes", json=corps, headers=cliente)
    assert reponse.status_code == 422
    erreurs = " | ".join(reponse.json()["erreurs"])
    for attendu in ("contient poisson", "pas adapté au régime grossesse", "pas servi à ce repas", "n'existe pas", "dépasse le budget"):
        assert attendu in erreurs


def test_semaine_vide_refusee(client, cliente, plats):
    reponse = client.post("/api/commandes", json=semaine(plats, lignes=[]), headers=cliente)
    assert reponse.status_code == 422
    assert reponse.json()["erreurs"] == ["La semaine doit contenir au moins un plat."]


def test_chaque_cliente_ne_voit_que_ses_commandes(client, cliente, autre_cliente, admin, plats):
    commande = client.post("/api/commandes", json=semaine(plats), headers=cliente).json()
    assert client.get("/api/commandes", headers=autre_cliente).json() == []
    assert client.get(f"/api/commandes/{commande['id']}", headers=autre_cliente).status_code == 404
    assert len(client.get("/api/commandes", headers=cliente).json()) == 1
    assert len(client.get("/api/commandes", headers=admin).json()) == 1  # the admin sees every order


def test_modifier_garde_le_prix_commande(client, cliente, admin, plats):
    commande = client.post("/api/commandes", json=semaine(plats), headers=cliente).json()
    ancien_prix = plats["dejeuner"]["prix"]
    plat = client.get(f"/api/plats/{plats['dejeuner']['id']}").json()
    plat["prix"] = ancien_prix + 5
    assert client.put(f"/api/plats/{plat['id']}", json=plat, headers=admin).status_code == 200

    une_ligne = semaine(plats, lignes=[{"jour": 1, "creneau": "dejeuner", "plat_id": plat["id"]}])
    reponse = client.put(f"/api/commandes/{commande['id']}", json=une_ligne, headers=cliente)
    assert reponse.status_code == 200
    assert reponse.json()["total"] == ancien_prix  # price when first ordered, not the new one
    assert reponse.json()["modifie_le"] is not None


def test_cycle_de_vie(client, cliente, plats):
    commande = client.post("/api/commandes", json=semaine(plats), headers=cliente).json()
    url = f"/api/commandes/{commande['id']}"
    assert client.delete(url, headers=cliente).status_code == 409  # cancel it first
    assert client.post(f"{url}/annulation", headers=cliente).json()["statut"] == "annulee"
    assert client.put(url, json=semaine(plats), headers=cliente).status_code == 409
    assert client.post(f"{url}/annulation", headers=cliente).status_code == 409
    assert client.delete(url, headers=cliente).status_code == 204
    assert client.get(url, headers=cliente).status_code == 404


def test_livraison_reservee_aux_admins(client, cliente, admin, plats):
    commande = client.post("/api/commandes", json=semaine(plats), headers=cliente).json()
    url = f"/api/commandes/{commande['id']}"
    assert client.post(f"{url}/livraison", headers=cliente).status_code == 403
    assert client.post(f"{url}/livraison", headers=admin).json()["statut"] == "livree"
    assert client.post(f"{url}/annulation", headers=cliente).status_code == 409  # delivered: read-only


def test_plat_dans_une_commande_a_livrer(client, cliente, admin, plats):
    commande = client.post("/api/commandes", json=semaine(plats), headers=cliente).json()
    plat_id = plats["dejeuner"]["id"]
    assert client.delete(f"/api/plats/{plat_id}", headers=admin).status_code == 409

    client.post(f"/api/commandes/{commande['id']}/livraison", headers=admin)
    assert client.delete(f"/api/plats/{plat_id}", headers=admin).status_code == 204
    livree = client.get(f"/api/commandes/{commande['id']}", headers=cliente).json()
    assert livree["lignes"][0]["plat_id"] is None  # link cleared
    assert livree["lignes"][0]["nom_plat"] == plats["dejeuner"]["nom"]  # history kept
    assert livree["total"] == commande["total"]
