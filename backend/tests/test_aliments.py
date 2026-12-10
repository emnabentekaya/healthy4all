"""/api/aliments: CRUD and the effect of a change on meals."""

NOUVEL_ALIMENT = {
    "nom": "Lentilles corail cuites",
    "categorie": "legumineuses",
    "familles": ["lentille"],
    "pour100g": {
        "macros": {"calories": 116, "proteines": 9, "glucides": 20, "sucres": 1, "fibres": 4,
                   "lipides": 0.5, "graisses_saturees": 0.1},
        "micros": {"sodium": 3, "potassium": 270, "calcium": 15, "fer": 2.5, "magnesium": 30,
                   "folates": 60, "vitamine_c": 1, "vitamine_d": 0},
    },
}


def test_lister_et_filtrer(client, catalogue):
    assert len(client.get("/api/aliments").json()) == 131
    viandes = client.get("/api/aliments", params={"categorie": "viandes-poissons"}).json()
    assert viandes and all(a["categorie"] == "viandes-poissons" for a in viandes)


def test_detail_et_introuvable(client, catalogue):
    assert client.get("/api/aliments/feta").json()["nom"] == "Feta"
    reponse = client.get("/api/aliments/inconnu")
    assert reponse.status_code == 404
    assert reponse.json() == {"detail": "Aliment introuvable."}


def test_creer_puis_supprimer(client, catalogue, admin):
    reponse = client.post("/api/aliments", json=NOUVEL_ALIMENT, headers=admin)
    assert reponse.status_code == 201
    assert reponse.json()["id"] == "lentilles-corail-cuites"
    assert client.delete("/api/aliments/lentilles-corail-cuites", headers=admin).status_code == 204
    assert client.get("/api/aliments/lentilles-corail-cuites").status_code == 404


def test_nom_deja_pris_sans_accents_ni_majuscules(client, catalogue, admin):
    reponse = client.post("/api/aliments", json={**NOUVEL_ALIMENT, "nom": "EPINARDS"}, headers=admin)
    assert reponse.status_code == 409
    assert "Épinards" in reponse.json()["detail"]


def test_sucres_superieurs_aux_glucides_refuses(client, catalogue, admin):
    mauvais = {**NOUVEL_ALIMENT, "pour100g": {**NOUVEL_ALIMENT["pour100g"],
               "macros": {**NOUVEL_ALIMENT["pour100g"]["macros"], "sucres": 25}}}
    assert client.post("/api/aliments", json=mauvais, headers=admin).status_code == 422


def test_modifier_recalcule_les_plats(client, catalogue, admin):
    poulet = client.get("/api/aliments/blanc-poulet").json()
    poulet["pour100g"]["macros"]["calories"] = 175  # 165 → 175 kcal pour 100 g
    reponse = client.put("/api/aliments/blanc-poulet", json=poulet, headers=admin)
    assert reponse.status_code == 200
    assert reponse.json()["plats_recalcules"] == 8
    # Couscous: 110 g of chicken, so +11 kcal (538 → 549).
    assert client.get("/api/plats/8").json()["macros"]["calories"] == 549


def test_modification_acceptee_meme_si_un_plat_devient_plus_gras(client, catalogue, admin):
    # No saturated fat ceiling any more (removed 2026-12-10): the meals are simply recalculated.
    souvlaki = next(p for p in client.get("/api/plats").json() if "Souvlaki" in p["nom"])
    feta = client.get("/api/aliments/feta").json()
    feta["pour100g"]["macros"]["graisses_saturees"] = 20
    reponse = client.put("/api/aliments/feta", json=feta, headers=admin)
    assert reponse.status_code == 200
    assert client.get("/api/aliments/feta").json()["pour100g"]["macros"]["graisses_saturees"] == 20
    apres = client.get(f"/api/plats/{souvlaki['id']}").json()
    assert apres["macros"]["graisses_saturees"] > souvlaki["macros"]["graisses_saturees"]


def test_aliment_utilise_ne_peut_pas_etre_supprime(client, catalogue, admin):
    reponse = client.delete("/api/aliments/ail", headers=admin)
    assert reponse.status_code == 409
    assert "7 plats" in reponse.json()["detail"]
