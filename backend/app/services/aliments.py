"""Rules for foods: unique names, ids that never change, and the effect of a change on meals."""

from sqlmodel import Session, select

from app.models import Aliment, Plat, PlatIngredient
from app.schemas.aliment import AlimentIn
from app.schemas.commun import SATURES_MAX
from app.services import plats as service_plats
from app.services.erreurs import Conflit, Introuvable, Invalide
from app.services.texte import normaliser, slug


def lister(session: Session, categorie: str | None = None) -> list[Aliment]:
    requete = select(Aliment).order_by(Aliment.nom)
    if categorie:
        requete = requete.where(Aliment.categorie == categorie)
    return list(session.exec(requete))


def obtenir(session: Session, aliment_id: str) -> Aliment:
    aliment = session.get(Aliment, aliment_id)
    if not aliment:
        raise Introuvable("Aliment introuvable.")
    return aliment


def creer(session: Session, donnees: AlimentIn) -> Aliment:
    nom = donnees.nom.strip()
    _verifier_nom(session, nom, sauf_id=None)
    base = slug(nom, "aliment")
    identifiant, n = base, 2
    while session.get(Aliment, identifiant):
        identifiant, n = f"{base}-{n}", n + 1
    aliment = Aliment(id=identifiant, **_champs(donnees))
    session.add(aliment)
    session.commit()
    session.refresh(aliment)
    return aliment


def modifier(session: Session, aliment_id: str, donnees: AlimentIn) -> tuple[Aliment, int]:
    """Meals store their calculated nutrition, so every meal using the food is recalculated.
    Refused if one of them would go over SATURES_MAX g of saturated fat. Returns the food and
    the number of meals recalculated. Everything is saved in one transaction."""
    aliment = obtenir(session, aliment_id)
    _verifier_nom(session, donnees.nom.strip(), sauf_id=aliment_id)
    champs = _champs(donnees)
    concernes = plats_utilisant(session, aliment_id)

    remplacement = {aliment_id: champs["pour100g"]}
    trop_gras = [
        p.nom for p in concernes
        if service_plats.nutriments(session, p.ingredients, remplacement)["macros"]["graisses_saturees"] > SATURES_MAX
    ]
    if trop_gras:
        raise Invalide(
            f"Avec ces valeurs, {', '.join(f'« {n} »' for n in trop_gras)} "
            f"dépasserai{'ent' if len(trop_gras) > 1 else 't'} {SATURES_MAX} g de graisses saturées."
        )

    for cle, valeur in champs.items():
        setattr(aliment, cle, valeur)
    session.add(aliment)
    session.flush()  # the recalculation below must read the new values
    for plat in concernes:
        service_plats.recalculer(session, plat)
    session.commit()
    session.refresh(aliment)
    return aliment, len(concernes)


def supprimer(session: Session, aliment_id: str) -> None:
    """A food still used in a recipe can't be deleted (the database refuses it too: RESTRICT)."""
    aliment = obtenir(session, aliment_id)
    plats = plats_utilisant(session, aliment_id)
    if plats:
        noms = ", ".join(p.nom for p in plats[:3]) + ("…" if len(plats) > 3 else "")
        raise Conflit(
            f"Utilisé par {len(plats)} plat{'s' if len(plats) > 1 else ''} ({noms}) : retirez-le d'abord des recettes."
        )
    session.delete(aliment)
    session.commit()


def plats_utilisant(session: Session, aliment_id: str) -> list[Plat]:
    """Meals whose recipe uses the food. A subquery rather than JOIN + DISTINCT: PostgreSQL can't
    compare `json` columns, so it refuses DISTINCT on a row that contains them (SQLite accepts it)."""
    lignes = select(PlatIngredient.plat_id).where(PlatIngredient.aliment_id == aliment_id)
    requete = select(Plat).where(Plat.id.in_(lignes)).order_by(Plat.nom)  # type: ignore[union-attr]
    return list(session.exec(requete))


def _verifier_nom(session: Session, nom: str, sauf_id: str | None) -> None:
    """Names are compared without case or accents: "Épinards" and "epinards" are the same food."""
    cherche = normaliser(nom)
    for autre in session.exec(select(Aliment)):
        if autre.id != sauf_id and normaliser(autre.nom) == cherche:
            raise Conflit(f"Un aliment s'appelle déjà « {autre.nom} ».")


def _champs(donnees: AlimentIn) -> dict:
    return {
        "nom": donnees.nom.strip(),
        "categorie": donnees.categorie,
        "familles": list(dict.fromkeys(donnees.familles)),
        "pour100g": donnees.pour100g.model_dump(),
    }
