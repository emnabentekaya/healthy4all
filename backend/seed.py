"""Demo data: loads the foods and meals of the Angular app (frontend/public/data) into the database.

Run from backend/, after the migrations:
    python -m alembic upgrade head
    python seed.py

Then creates the demo accounts of .env (ADMIN_…, CLIENT_…: a patient who composes her own weeks,
NUTRITIONNISTE_…: a validated dietitian, PATIENT_…: a patient waiting for a dietitian) and one order
for the demo client.

Safe to run again: a table that already has rows is left alone, an existing account is kept. Meals keep the ids of plats.json,
because orders and nutritionist plans saved in browsers point to them. Each meal goes through
the same service as the API, so its nutrition is recalculated from its ingredients.
"""

import json
import re
from pathlib import Path
from typing import Any

from sqlalchemy import text
from sqlmodel import Session, select

from app.config import parametres
from app.models import Aliment, Plat, Role, Utilisateur
from app.schemas.aliment import AlimentIn
from app.schemas.auth import InscriptionIn
from app.schemas.commande import CommandeIn, LigneIn
from app.schemas.plat import PlatIn
from app.services import commandes as service_commandes
from app.services import plats as service_plats
from app.services import utilisateurs as service_utilisateurs

DONNEES = Path(__file__).resolve().parent.parent / "frontend" / "public" / "data"


def en_snake_case(valeur: Any) -> Any:
    """The JSON files use Angular's camelCase keys (graissesSaturees); the API uses snake_case."""
    if isinstance(valeur, dict):
        return {re.sub(r"(?<!^)(?=[A-Z])", "_", k).lower(): en_snake_case(v) for k, v in valeur.items()}
    if isinstance(valeur, list):
        return [en_snake_case(v) for v in valeur]
    return valeur


def lire(nom: str) -> list[dict]:
    return en_snake_case(json.loads((DONNEES / nom).read_text(encoding="utf-8")))


def charger(session: Session) -> dict[str, int]:
    """Fills the empty tables. Returns how many foods and meals were added."""
    ajoutes = {"aliments": 0, "plats": 0}

    if not session.exec(select(Aliment)).first():
        for brut in lire("aliments.json"):
            donnees = AlimentIn.model_validate(brut)  # same checks as POST /api/aliments
            session.add(Aliment(id=brut["id"], **donnees.model_dump()))
            ajoutes["aliments"] += 1
        session.commit()

    if not session.exec(select(Plat)).first():
        for brut in lire("plats.json"):
            plat = service_plats.creer(session, PlatIn.model_validate(brut), plat_id=brut["id"])
            if plat.slug != brut["slug"]:
                # Keep the slug of the JSON file: it is the meal's public URL.
                plat.slug = brut["slug"]
                session.add(plat)
                session.commit()
            ajoutes["plats"] += 1
        # Ids were given by hand: move PostgreSQL's counter past them, or the next POST would
        # try id 1 again. SQLite needs nothing (it uses the highest id + 1).
        if session.get_bind().dialect.name == "postgresql":
            session.exec(text("SELECT setval(pg_get_serial_sequence('plat', 'id'), (SELECT MAX(id) FROM plat))"))
            session.commit()

    return ajoutes


def ecarts_avec_le_fichier(session: Session) -> list[str]:
    """Meals whose nutrition calculated by the API differs from plats.json (calculated by Angular)."""
    fichier = {p["id"]: p for p in lire("plats.json")}
    ecarts = []
    for plat in session.exec(select(Plat)):
        attendu = fichier.get(plat.id)
        if attendu and (plat.macros != attendu["macros"] or plat.micros != attendu["micros"]):
            ecarts.append(plat.slug)
    return ecarts


def creer_compte(
    session: Session, cle: str, role: Role, prenom: str, nom: str, souhaite_suivi: bool = False
) -> Utilisateur | None:
    """The account `<cle>_EMAIL` / `<cle>_MOT_DE_PASSE` of .env, through the sign-up service of the API
    (so the password is hashed the same way). Skipped when the e-mail or password is missing.
    The demo dietitian is validated straight away (in real use, an admin does it)."""
    p = parametres()
    email = getattr(p, f"{cle}_email")
    mot_de_passe = getattr(p, f"{cle}_mot_de_passe")
    if not email or not mot_de_passe:
        print(f"Compte {cle} : e-mail ou mot de passe absent de .env, ignoré.")
        return None
    existant = session.exec(select(Utilisateur).where(Utilisateur.email == email.lower())).first()
    if existant:
        return existant
    donnees = InscriptionIn(
        email=email, mot_de_passe=mot_de_passe, prenom=prenom, nom=nom, adresse="Tunis", souhaite_suivi=souhaite_suivi
    )
    compte = service_utilisateurs.inscrire(session, donnees, role)
    if role == Role.NUTRITIONNISTE:
        compte.numero_professionnel = "DT-DEMO-0001"
        session.add(compte)
        session.commit()
    print(f"Compte {cle} créé : {compte.email}")
    return compte


def commande_demo(session: Session, client: Utilisateur) -> None:
    """Three days of pregnancy meals for the demo client, through the order service (every rule applies)."""
    if service_commandes.lister(session, client):
        return
    plats = list(session.exec(select(Plat).order_by(Plat.id)))

    def premier(creneau: str) -> int:
        return next(p.id for p in plats if "grossesse" in p.regimes and creneau in p.creneaux)

    lignes = [LigneIn(jour=j, creneau=c, plat_id=premier(c)) for j in (0, 1, 2) for c in ("petit-dejeuner", "dejeuner", "diner")]
    commande = service_commandes.creer(session, client, CommandeIn(regime_id="grossesse", budget=300, lignes=lignes))
    print(f"Commande de démo n°{commande.id} créée : {commande.total} DT.")


if __name__ == "__main__":
    from app.database import moteur

    with Session(moteur()) as session:
        resultat = charger(session)
        print(f"{resultat['aliments']} aliments et {resultat['plats']} plats ajoutés.")
        ecarts = ecarts_avec_le_fichier(session)
        print("Valeurs identiques à plats.json." if not ecarts else f"Valeurs différentes : {', '.join(ecarts)}")
        creer_compte(session, "admin", Role.ADMIN, "Admin", "Healthy for All")
        client = creer_compte(session, "client", Role.CLIENT, "Salma", "Ben Salah")
        creer_compte(session, "nutritionniste", Role.NUTRITIONNISTE, "Nadia", "Trabelsi")
        creer_compte(session, "patient", Role.CLIENT, "Amel", "Gharbi", souhaite_suivi=True)
        if client:
            commande_demo(session, client)
