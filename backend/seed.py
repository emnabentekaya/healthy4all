"""Demo data: loads the foods and meals of the Angular app (frontend/public/data) into the database.

Run from backend/, after the migrations:
    python -m alembic upgrade head
    python seed.py

Safe to run again: a table that already has rows is left alone. Meals keep the ids of plats.json,
because orders and nutritionist plans saved in browsers point to them. Each meal goes through
the same service as the API, so its nutrition is recalculated from its ingredients.
"""

import json
import re
from pathlib import Path
from typing import Any

from sqlalchemy import text
from sqlmodel import Session, select

from app.models import Aliment, Plat
from app.schemas.aliment import AlimentIn
from app.schemas.plat import PlatIn
from app.services import plats as service_plats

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


if __name__ == "__main__":
    from app.database import moteur

    with Session(moteur()) as session:
        resultat = charger(session)
        print(f"{resultat['aliments']} aliments et {resultat['plats']} plats ajoutés.")
        ecarts = ecarts_avec_le_fichier(session)
        print("Valeurs identiques à plats.json." if not ecarts else f"Valeurs différentes : {', '.join(ecarts)}")
