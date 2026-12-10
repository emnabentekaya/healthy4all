"""/api/plats: CRUD, calculated nutrition and business rules."""

NOUVEAU_PLAT = {
    "nom": "Bol test poulet, riz et brocolis",
    "cuisine": "Healthy",
    "description": "Poulet grillé, riz complet et brocolis vapeur, un filet d'huile d'olive.",
    "prix": 12,
    "poids": 380,
    "index_glycemique": "bas",
    "creneaux": ["dejeuner"],
    "regimes": ["diabete-type-2"],
    "allergenes": [],
    "atouts": ["Riche en protéines"],
    "ingredients": [
        {"aliment_id": "blanc-poulet", "nom": "Blanc de poulet grillé", "grammes": 120, "role": "proteine"},
        {"aliment_id": "riz-complet", "nom": "Riz complet cuit", "grammes": 150, "role": "glucide"},
        {"aliment_id": "brocoli", "nom": "Brocoli", "grammes": 100},
        {"aliment_id": "huile-olive", "nom": "Huile d'olive vierge extra", "grammes": 5, "quantite": "1 c. à café"},
    ],
}


def test_lister_et_filtrer(client, catalogue):
    assert len(client.get("/api/plats").json()) == 51
    collations = client.get("/api/plats", params={"creneau": "collation", "regime": "grossesse"}).json()
    assert collations and all("collation" in p["creneaux"] and "grossesse" in p["regimes"] for p in collations)


def test_detail_par_id_et_par_slug(client, catalogue):
    plat = client.get("/api/plats/8").json()
    assert plat["slug"] == "couscous-orge-poulet-legumes"
    assert plat["ingredients"][0]["aliment_id"] == "couscous-orge"
    assert client.get("/api/plats/par-slug/couscous-orge-poulet-legumes").json()["id"] == 8
    assert client.get("/api/plats/999").status_code == 404


def test_creer_calcule_les_valeurs(client, catalogue, admin):
    reponse = client.post("/api/plats", json=NOUVEAU_PLAT, headers=admin)
    assert reponse.status_code == 201
    plat = reponse.json()
    assert plat["slug"] == "bol-test-poulet-riz-et-brocolis"
    assert plat["id"] == 53  # after the highest id of plats.json
    # Same values as the hand calculation and the Angular form.
    assert plat["macros"] | {} == {
        "calories": 461, "proteines": 44.1, "glucides": 42.8, "sucres": 2.0, "fibres": 5.0,
        "lipides": 11.2, "graisses_saturees": 2.2,
    }


def test_macros_envoyees_sont_ignorees(client, catalogue, admin):
    triche = {**NOUVEAU_PLAT, "macros": {"calories": 1}}
    assert client.post("/api/plats", json=triche, headers=admin).json()["macros"]["calories"] == 461


def test_nom_deja_pris(client, catalogue, admin):
    reponse = client.post("/api/plats", json={**NOUVEAU_PLAT, "nom": "LABLABI LÉGER"}, headers=admin)
    assert reponse.status_code == 409


def test_aliment_inconnu(client, catalogue, admin):
    plat = {**NOUVEAU_PLAT, "ingredients": [{"aliment_id": "licorne", "nom": "Licorne", "grammes": 100}]}
    reponse = client.post("/api/plats", json=plat, headers=admin)
    assert reponse.status_code == 422
    assert "licorne" in reponse.json()["detail"]


def test_plus_de_plafond_de_graisses_saturees(client, catalogue, admin):
    # The 5 g per portion rule was removed on 2026-12-10: a richer meal is accepted as calculated.
    gras = {**NOUVEAU_PLAT, "ingredients": [*NOUVEAU_PLAT["ingredients"],
            {"aliment_id": "feta", "nom": "Feta", "grammes": 30}]}
    reponse = client.post("/api/plats", json=gras, headers=admin)
    assert reponse.status_code == 201
    assert reponse.json()["macros"]["graisses_saturees"] == 6.7


def test_deux_proteines_principales_refusees(client, catalogue, admin):
    lignes = [dict(i) for i in NOUVEAU_PLAT["ingredients"]]
    lignes[2]["role"] = "proteine"
    assert client.post("/api/plats", json={**NOUVEAU_PLAT, "ingredients": lignes}, headers=admin).status_code == 422


def test_modifier_garde_le_slug(client, catalogue, admin):
    plat = client.get("/api/plats/8").json()
    plat["nom"] = "Couscous d'orge renommé"
    plat["ingredients"][1]["grammes"] = 220  # more chicken
    reponse = client.put("/api/plats/8", json=plat, headers=admin)
    assert reponse.status_code == 200
    assert reponse.json()["slug"] == "couscous-orge-poulet-legumes"
    assert reponse.json()["macros"]["calories"] > 538


def test_supprimer(client, catalogue, admin):
    assert client.delete("/api/plats/8", headers=admin).status_code == 204
    assert client.get("/api/plats/8").status_code == 404
    # Its ingredient lines went with it: chicken can now lose one user.
    assert client.delete("/api/plats/8", headers=admin).status_code == 404
