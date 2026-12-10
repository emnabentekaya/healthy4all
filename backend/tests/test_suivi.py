"""Dietitian accounts, follow-up requests, taking a patient in charge, and weeks composed by the dietitian."""

from sqlmodel import select

from app.models import Plat
from app.services.commandes import prochain_lundi

MOT_DE_PASSE = "motdepasse1"
DOSSIER = {
    "sexe": "femme", "age": 31, "taille": 165, "poids": 64, "activite": "leger",
    "regimes": ["grossesse"], "notes": "", "allergenes": ["poisson"], "aliments_exclus": [],
    "objectifs": {"calories": 2100, "proteines": 85, "glucides": 260, "lipides": 75},
}


def inscrire_patient(client, email="amel@test.tn", suivi=True):
    corps = {"email": email, "mot_de_passe": MOT_DE_PASSE, "nom": "Gharbi", "prenom": "Amel", "souhaite_suivi": suivi}
    reponse = client.post("/api/auth/inscription", json=corps)
    assert reponse.status_code == 201
    return reponse.json()


def connecter(client, email):
    return client.post("/api/auth/connexion", data={"username": email, "password": MOT_DE_PASSE})


def entete(client, email):
    return {"Authorization": f"Bearer {connecter(client, email).json()['access_token']}"}


def plat_pour(session, creneau, avec_role=None):
    """A pregnancy meal of that slot, without fish (the patient's allergen)."""
    for plat in session.exec(select(Plat).order_by(Plat.id)):
        if "grossesse" in plat.regimes and creneau in plat.creneaux and "poisson" not in plat.allergenes:
            if avec_role is None or any(i.role == avec_role for i in plat.ingredients):
                return plat
    raise AssertionError("aucun plat")


def prendre_en_charge(client, nutritionniste, patient_id):
    reponse = client.post(f"/api/patients/{patient_id}/prise-en-charge", json=DOSSIER, headers=nutritionniste)
    assert reponse.status_code == 200, reponse.json()
    return reponse.json()


# --- Accounts -------------------------------------------------------------------------------

def test_une_dieteticienne_attend_la_validation_de_l_admin(client, admin):
    corps = {"email": "Nadia@Cabinet.tn", "mot_de_passe": MOT_DE_PASSE, "nom": "Trabelsi", "prenom": "Nadia",
             "telephone": "+216 22 000 000", "numero_professionnel": "DT-2024-0153"}
    compte = client.post("/api/auth/inscription-nutritionniste", json=corps).json()
    assert compte["role"] == "nutritionniste" and compte["statut"] == "en_attente"

    refus = connecter(client, "nadia@cabinet.tn")
    assert refus.status_code == 403 and "en attente de validation" in refus.json()["detail"]

    en_attente = client.get("/api/nutritionnistes?statut=en_attente", headers=admin).json()
    assert [c["email"] for c in en_attente] == ["nadia@cabinet.tn"]
    assert client.post(f"/api/nutritionnistes/{compte['id']}/validation", headers=admin).json()["statut"] == "actif"
    assert connecter(client, "nadia@cabinet.tn").status_code == 200


def test_une_dieteticienne_refusee_ne_peut_pas_se_connecter(client, admin):
    corps = {"email": "x@cabinet.tn", "mot_de_passe": MOT_DE_PASSE, "nom": "X", "prenom": "Y",
             "telephone": "+216 22 000 001", "numero_professionnel": "faux"}
    compte = client.post("/api/auth/inscription-nutritionniste", json=corps).json()
    client.post(f"/api/nutritionnistes/{compte['id']}/refus", headers=admin)
    reponse = connecter(client, "x@cabinet.tn")
    assert reponse.status_code == 403 and "refusée" in reponse.json()["detail"]


def test_seul_l_admin_valide_les_dieteticiennes(client, cliente, nutritionniste):
    assert client.get("/api/nutritionnistes", headers=cliente).status_code == 403
    assert client.get("/api/nutritionnistes", headers=nutritionniste).status_code == 403


def test_un_patient_est_actif_tout_de_suite(client):
    patient = inscrire_patient(client, suivi=False)
    assert patient["statut"] == "actif" and patient["souhaite_suivi"] is False
    assert connecter(client, "amel@test.tn").status_code == 200


# --- Follow-up ------------------------------------------------------------------------------

def test_seuls_les_patients_qui_le_demandent_sont_proposes(client, nutritionniste):
    inscrire_patient(client, "suivi@test.tn", suivi=True)
    inscrire_patient(client, "repas@test.tn", suivi=False)
    demandes = client.get("/api/patients/demandes", headers=nutritionniste).json()
    assert [d["email"] for d in demandes] == ["suivi@test.tn"]
    assert demandes[0]["dossier"] is None


def test_prise_en_charge(client, nutritionniste, autre_nutritionniste):
    patient = inscrire_patient(client)
    suivi = prendre_en_charge(client, nutritionniste, patient["id"])
    assert suivi["dossier"]["regimes"] == ["grossesse"]
    assert client.get("/api/patients/demandes", headers=nutritionniste).json() == []
    assert [p["id"] for p in client.get("/api/patients", headers=nutritionniste).json()] == [patient["id"]]

    # The patient sees who follows them; another dietitian can neither take nor see them.
    moi = client.get("/api/auth/moi", headers=entete(client, "amel@test.tn")).json()
    assert moi["nutritionniste_id"] is not None and moi["nutritionniste_nom"] == "T Test"
    second = client.post(f"/api/patients/{patient['id']}/prise-en-charge", json=DOSSIER, headers=autre_nutritionniste)
    assert second.status_code == 409
    assert client.get(f"/api/patients/{patient['id']}", headers=autre_nutritionniste).status_code == 404


def test_objectifs_incoherents_refuses(client, nutritionniste):
    patient = inscrire_patient(client)
    dossier = {**DOSSIER, "objectifs": {"calories": 1500, "proteines": 85, "glucides": 260, "lipides": 75}}
    reponse = client.post(f"/api/patients/{patient['id']}/prise-en-charge", json=dossier, headers=nutritionniste)
    assert reponse.status_code == 422


def test_un_client_n_accede_pas_a_l_espace_dieteticienne(client, cliente):
    assert client.get("/api/patients", headers=cliente).status_code == 403


# --- Weeks composed by the dietitian --------------------------------------------------------

def test_la_semaine_de_la_dieteticienne_est_commandee(client, session, catalogue, nutritionniste):
    patient = inscrire_patient(client)
    prendre_en_charge(client, nutritionniste, patient["id"])
    dejeuner = plat_pour(session, "dejeuner", avec_role="proteine")
    standard = next(i.grammes for i in dejeuner.ingredients if i.role == "proteine")
    corps = {"semaine_du": prochain_lundi().isoformat(), "lignes": [
        {"jour": 0, "creneau": "dejeuner", "plat_id": dejeuner.id, "proteine": standard * 1.5},
        {"jour": 0, "creneau": "petit-dejeuner", "plat_id": plat_pour(session, "petit-dejeuner").id},
    ]}
    reponse = client.post(f"/api/patients/{patient['id']}/programmes", json=corps, headers=nutritionniste)
    assert reponse.status_code == 201, reponse.json()
    semaine = reponse.json()
    assert semaine["statut"] == "validee" and semaine["budget"] is None and semaine["nutritionniste_id"]
    assert semaine["lignes"][0]["proteine"] == standard * 1.5

    # It is an order of the patient, which they see but can't change, and they can't order themselves.
    au_patient = entete(client, "amel@test.tn")
    assert [c["id"] for c in client.get("/api/commandes", headers=au_patient).json()] == [semaine["id"]]
    assert client.post(f"/api/commandes/{semaine['id']}/annulation", headers=au_patient).status_code == 403
    commande = {"regime_id": "grossesse", "budget": 100, "lignes": [{"jour": 1, "creneau": "dejeuner", "plat_id": dejeuner.id}]}
    assert client.post("/api/commandes", json=commande, headers=au_patient).status_code == 403

    # One week per patient and Monday.
    deuxieme = client.post(f"/api/patients/{patient['id']}/programmes", json=corps, headers=nutritionniste)
    assert deuxieme.status_code == 422 and "déjà une semaine" in " ".join(deuxieme.json()["erreurs"])


def test_toutes_les_regles_du_programme_sont_signalees(client, session, catalogue, nutritionniste):
    patient = inscrire_patient(client)
    prendre_en_charge(client, nutritionniste, patient["id"])
    plats = list(session.exec(select(Plat).order_by(Plat.id)))
    poisson = next(p for p in plats if "poisson" in p.allergenes and "dejeuner" in p.creneaux)
    hors_regime = next(p for p in plats if "grossesse" not in p.regimes)
    ajustable = plat_pour(session, "dejeuner", avec_role="proteine")
    standard = next(i.grammes for i in ajustable.ingredients if i.role == "proteine")
    corps = {"semaine_du": "2020-01-06", "lignes": [
        {"jour": 0, "creneau": "dejeuner", "plat_id": poisson.id},
        {"jour": 1, "creneau": hors_regime.creneaux[0], "plat_id": hors_regime.id},
        {"jour": 2, "creneau": "dejeuner", "plat_id": ajustable.id, "proteine": standard * 3},
        {"jour": 2, "creneau": "dejeuner", "plat_id": ajustable.id},
    ]}
    reponse = client.post(f"/api/patients/{patient['id']}/programmes", json=corps, headers=nutritionniste)
    assert reponse.status_code == 422
    erreurs = " | ".join(reponse.json()["erreurs"])
    for attendu in ("4 prochains lundis", "contient poisson", "pas adapté au régime grossesse",
                    "doit rester entre", "qu'une fois"):
        assert attendu in erreurs


def test_fin_de_suivi(client, session, catalogue, nutritionniste):
    patient = inscrire_patient(client)
    prendre_en_charge(client, nutritionniste, patient["id"])
    corps = {"semaine_du": prochain_lundi().isoformat(),
             "lignes": [{"jour": 0, "creneau": "dejeuner", "plat_id": plat_pour(session, "dejeuner").id}]}
    semaine = client.post(f"/api/patients/{patient['id']}/programmes", json=corps, headers=nutritionniste).json()

    assert client.post(f"/api/patients/{patient['id']}/fin-de-suivi", headers=nutritionniste).status_code == 204
    au_patient = entete(client, "amel@test.tn")
    commandes = client.get("/api/commandes", headers=au_patient).json()
    assert [(c["id"], c["statut"]) for c in commandes] == [(semaine["id"], "annulee")]
    assert client.get("/api/auth/moi", headers=au_patient).json()["nutritionniste_id"] is None
    # Back in the requests (they still want a dietitian), without the previous file.
    demandes = client.get("/api/patients/demandes", headers=nutritionniste).json()
    assert [d["id"] for d in demandes] == [patient["id"]] and demandes[0]["dossier"] is None


def test_le_patient_peut_retirer_sa_demande(client, nutritionniste):
    patient = inscrire_patient(client)
    prendre_en_charge(client, nutritionniste, patient["id"])
    au_patient = entete(client, "amel@test.tn")
    moi = client.put("/api/auth/moi/suivi", json={"souhaite_suivi": False}, headers=au_patient).json()
    assert moi["souhaite_suivi"] is False and moi["nutritionniste_id"] is None
    assert client.get("/api/patients", headers=nutritionniste).json() == []
    assert client.get("/api/patients/demandes", headers=nutritionniste).json() == []
