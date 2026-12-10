"""Rules for meals: unique names, slugs that never change, nutrition always calculated, and who
may change a meal (an administrator: any meal; a dietitian: only the meals she created)."""

from collections.abc import Mapping, Sequence
from decimal import Decimal
from typing import Any

from sqlmodel import Session, select

from app.models import Aliment, LigneCommande, Plat, PlatIngredient, Role, Utilisateur
from app.schemas.plat import IngredientIn, PlatIn
from app.services import commandes, nutrition
from app.services.erreurs import Conflit, Interdit, Introuvable, Invalide
from app.services.texte import normaliser, slug


def auteur_id(utilisateur: Utilisateur | None) -> int | None:
    """The author recorded on a new meal or food: the dietitian who creates it. An administrator
    (or seed.py) adds to the house catalogue, which has no author."""
    return utilisateur.id if utilisateur and utilisateur.role == Role.NUTRITIONNISTE else None


def peut_gerer(utilisateur: Utilisateur, objet: Plat | Aliment) -> bool:
    """An administrator manages everything; a dietitian only what she created."""
    return utilisateur.role == Role.ADMIN or (objet.auteur_id is not None and objet.auteur_id == utilisateur.id)


def _verifier_droits(utilisateur: Utilisateur, plat: Plat) -> None:
    if not peut_gerer(utilisateur, plat):
        raise Interdit(f"« {plat.nom} » n'a pas été créé par vous : seul un administrateur peut le modifier ou le supprimer.")


def lister(session: Session, regime: str | None = None, creneau: str | None = None) -> list[Plat]:
    """Filtered in Python: diets and slots are JSON lists, and there are about fifty meals."""
    plats = list(session.exec(select(Plat).order_by(Plat.id)))
    return [
        p for p in plats
        if (not regime or regime in p.regimes) and (not creneau or creneau in p.creneaux)
    ]


def obtenir(session: Session, plat_id: int) -> Plat:
    plat = session.get(Plat, plat_id)
    if not plat:
        raise Introuvable("Plat introuvable.")
    return plat


def obtenir_par_slug(session: Session, slug_plat: str) -> Plat:
    plat = session.exec(select(Plat).where(Plat.slug == slug_plat)).first()
    if not plat:
        raise Introuvable("Plat introuvable.")
    return plat


def creer(session: Session, donnees: PlatIn, utilisateur: Utilisateur | None = None, plat_id: int | None = None) -> Plat:
    """`utilisateur`: who creates it (a dietitian becomes its author). `plat_id` is only given by
    seed.py, to keep the ids of plats.json (orders point to them)."""
    _verifier_nom(session, donnees.nom.strip(), sauf_id=None)
    calcul = nutriments(session, donnees.ingredients)
    base = slug(donnees.nom, "plat")
    valeur, n = base, 2
    while session.exec(select(Plat).where(Plat.slug == valeur)).first():
        valeur, n = f"{base}-{n}", n + 1
    plat = Plat(id=plat_id, slug=valeur, auteur_id=auteur_id(utilisateur), **_champs(donnees), **calcul)
    plat.ingredients = _lignes(donnees.ingredients)
    session.add(plat)
    session.commit()
    session.refresh(plat)
    return plat


def modifier(session: Session, utilisateur: Utilisateur, plat_id: int, donnees: PlatIn) -> Plat:
    """The slug is kept: it is the meal's public URL, and links already shared must keep working.
    The author is kept too, even when an administrator edits a dietitian's meal."""
    plat = obtenir(session, plat_id)
    _verifier_droits(utilisateur, plat)
    _verifier_nom(session, donnees.nom.strip(), sauf_id=plat_id)
    calcul = nutriments(session, donnees.ingredients)
    for cle, valeur in {**_champs(donnees), **calcul}.items():
        setattr(plat, cle, valeur)
    plat.ingredients = _lignes(donnees.ingredients)  # old lines are deleted (delete-orphan)
    session.add(plat)
    session.commit()
    session.refresh(plat)
    return plat


def supprimer(session: Session, utilisateur: Utilisateur, plat_id: int) -> None:
    """A meal in an order still to deliver can't be deleted. Delivered or cancelled orders keep
    their lines (name, price, quantity): only the link to the meal is cleared."""
    plat = obtenir(session, plat_id)
    _verifier_droits(utilisateur, plat)
    if commandes.plat_a_livrer(session, plat_id):
        raise Conflit(f"« {plat.nom} » fait partie d'une commande à livrer : il ne peut pas être supprimé.")
    for ligne in session.exec(select(LigneCommande).where(LigneCommande.plat_id == plat_id)):
        ligne.plat_id = None
        session.add(ligne)
    session.delete(plat)
    session.commit()


def nutriments(
    session: Session,
    ingredients: Sequence[IngredientIn | PlatIngredient],
    remplacements: Mapping[str, Mapping[str, Any]] | None = None,
) -> dict[str, dict[str, float]]:
    """Nutrition of a list of ingredients. `remplacements` (food id → pour100g) tries new values
    for a food before saving them: used when a food changes (services/aliments.py)."""
    remplacements = remplacements or {}
    ids = {i.aliment_id for i in ingredients}
    aliments = {a.id: a for a in session.exec(select(Aliment).where(Aliment.id.in_(ids)))}  # type: ignore[attr-defined]
    inconnus = sorted(ids - aliments.keys() - remplacements.keys())
    if inconnus:
        raise Invalide(f"Aliment inconnu : {', '.join(inconnus)}.")
    return nutrition.calculer(
        (i.grammes, remplacements.get(i.aliment_id) or aliments[i.aliment_id].pour100g) for i in ingredients
    )


def recalculer(session: Session, plat: Plat) -> None:
    """Stores the meal's nutrition again from its ingredients (after one of its foods changed)."""
    calcul = nutriments(session, plat.ingredients)
    plat.macros, plat.micros = calcul["macros"], calcul["micros"]
    session.add(plat)


def _verifier_nom(session: Session, nom: str, sauf_id: int | None) -> None:
    cherche = normaliser(nom)
    for autre in session.exec(select(Plat)):
        if autre.id != sauf_id and normaliser(autre.nom) == cherche:
            raise Conflit(f"Un plat s'appelle déjà « {autre.nom} ».")


def _champs(donnees: PlatIn) -> dict:
    return {
        "nom": donnees.nom.strip(),
        "cuisine": donnees.cuisine.strip(),
        "description": donnees.description.strip(),
        "prix": Decimal(str(donnees.prix)),
        "poids": donnees.poids,
        "index_glycemique": donnees.index_glycemique,
        "creneaux": list(donnees.creneaux),
        "regimes": list(donnees.regimes),
        "allergenes": list(donnees.allergenes),
        "atouts": [a.strip() for a in donnees.atouts],
    }


def _lignes(ingredients: Sequence[IngredientIn]) -> list[PlatIngredient]:
    return [
        PlatIngredient(
            position=n,
            aliment_id=i.aliment_id,
            nom=i.nom.strip(),
            grammes=i.grammes,
            quantite=(i.quantite or "").strip() or None,
            role=i.role,
        )
        for n, i in enumerate(ingredients)
    ]
