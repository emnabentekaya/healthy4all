"""/api/aliments: foods and their values per 100 g. Thin router: validate, call the service, answer."""

from fastapi import APIRouter, Path, Query, status

from app.database import SessionDep
from app.security import GestionnaireCatalogue
from app.schemas.aliment import AlimentIn, AlimentModifie, AlimentOut
from app.schemas.commun import CategorieAliment, ErreurOut
from app.services import aliments as service

router = APIRouter(prefix="/aliments", tags=["Aliments"])

ID = Path(description="Identifiant de l'aliment (ex. blanc-poulet).", examples=["blanc-poulet"])
# Administrators and dietitians may add; a dietitian may change or delete only what she created.
# 401 without a token, 403 with a client's token or on someone else's item.
ADMIN = {
    401: {"model": ErreurOut, "description": "Jeton absent, invalide ou expiré."},
    403: {"model": ErreurOut, "description": "Réservé aux administrateurs et aux diététiciennes ; une diététicienne ne modifie que ses aliments, et seulement s'ils ne servent qu'à ses plats."},
}
INTROUVABLE = {404: {"model": ErreurOut, "description": "Aliment introuvable."}}
INVALIDE = {422: {"description": "Données invalides (par exemple plus de sucres que de glucides)."}}


@router.get("", summary="Lister les aliments", response_model=list[AlimentOut])
def lister(
    session: SessionDep,
    categorie: CategorieAliment | None = Query(default=None, description="Ne garder qu'une catégorie."),
) -> list[AlimentOut]:
    """Tous les aliments, triés par nom, avec leurs valeurs pour 100 g et leurs familles « je n'aime pas »."""
    return [AlimentOut.model_validate(a) for a in service.lister(session, categorie)]


@router.get("/{aliment_id}", summary="Détail d'un aliment", response_model=AlimentOut, responses=INTROUVABLE)
def obtenir(session: SessionDep, aliment_id: str = ID) -> AlimentOut:
    """Un aliment par son identifiant."""
    return AlimentOut.model_validate(service.obtenir(session, aliment_id))


@router.post(
    "",
    summary="Ajouter un aliment",
    response_model=AlimentOut,
    status_code=status.HTTP_201_CREATED,
    responses={**ADMIN, 409: {"model": ErreurOut, "description": "Un aliment porte déjà ce nom."}, **INVALIDE},
)
def creer(session: SessionDep, utilisateur: GestionnaireCatalogue, donnees: AlimentIn) -> AlimentOut:
    """Crée un aliment. L'identifiant est fait à partir du nom et ne changera plus.
    Les noms sont comparés sans majuscules ni accents. **Administrateurs et diététiciennes** ; un aliment
    ajouté par une diététicienne porte son nom (`auteur`)."""
    return AlimentOut.model_validate(service.creer(session, donnees, utilisateur))


@router.put(
    "/{aliment_id}",
    summary="Modifier un aliment",
    response_model=AlimentModifie,
    responses={**ADMIN, **INTROUVABLE, 409: {"model": ErreurOut, "description": "Un autre aliment porte déjà ce nom."}, **INVALIDE},
)
def modifier(session: SessionDep, utilisateur: GestionnaireCatalogue, donnees: AlimentIn, aliment_id: str = ID) -> AlimentModifie:
    """Modifie un aliment. Les valeurs nutritionnelles des plats qui l'utilisent sont recalculées ;
    la modification est refusée si l'un d'eux dépassait alors 5 g de graisses saturées. **Administrateurs** (tous les
    aliments) **et diététiciennes** (leurs aliments, tant qu'ils ne servent qu'à leurs propres plats)."""
    aliment, nombre = service.modifier(session, utilisateur, aliment_id, donnees)
    return AlimentModifie(aliment=AlimentOut.model_validate(aliment), plats_recalcules=nombre)


@router.delete(
    "/{aliment_id}",
    summary="Supprimer un aliment",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={**ADMIN, **INTROUVABLE, 409: {"model": ErreurOut, "description": "L'aliment est encore utilisé par un plat."}},
)
def supprimer(session: SessionDep, utilisateur: GestionnaireCatalogue, aliment_id: str = ID) -> None:
    """Supprime un aliment qu'aucune recette n'utilise. **Administrateurs** (tous les aliments) **et diététiciennes**
    (seulement les aliments qu'elles ont ajoutés)."""
    service.supprimer(session, utilisateur, aliment_id)
