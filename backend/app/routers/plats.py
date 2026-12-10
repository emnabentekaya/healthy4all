"""/api/plats: the meal catalogue. Thin router: validate, call the service, answer."""

from fastapi import APIRouter, Path, Query, status

from app.database import SessionDep
from app.security import GestionnaireCatalogue
from app.schemas.commun import Creneau, ErreurOut, RegimeId
from app.schemas.plat import PlatIn, PlatOut
from app.services import plats as service

router = APIRouter(prefix="/plats", tags=["Plats"])

ID = Path(description="Identifiant du plat.", examples=[8])
# Administrators and dietitians may add; a dietitian may change or delete only what she created.
# 401 without a token, 403 with a client's token or on someone else's item.
ADMIN = {
    401: {"model": ErreurOut, "description": "Jeton absent, invalide ou expiré."},
    403: {"model": ErreurOut, "description": "Réservé aux administrateurs et aux diététiciennes ; une diététicienne ne modifie que ses plats."},
}
INTROUVABLE = {404: {"model": ErreurOut, "description": "Plat introuvable."}}
NOM_PRIS = {409: {"model": ErreurOut, "description": "Un plat porte déjà ce nom."}}
INVALIDE = {422: {"description": "Données invalides ou aliment inconnu."}}


@router.get("", summary="Lister les plats", response_model=list[PlatOut])
def lister(
    session: SessionDep,
    regime: RegimeId | None = Query(default=None, description="Ne garder que les plats adaptés à ce régime."),
    creneau: Creneau | None = Query(default=None, description="Ne garder que les plats servis à ce repas."),
) -> list[PlatOut]:
    """Le catalogue, avec les ingrédients et les valeurs nutritionnelles calculées de chaque plat."""
    return [PlatOut.model_validate(p) for p in service.lister(session, regime, creneau)]


@router.get("/par-slug/{slug}", summary="Trouver un plat par son adresse", response_model=PlatOut, responses=INTROUVABLE)
def par_slug(
    session: SessionDep,
    slug: str = Path(description="Adresse publique du plat.", examples=["couscous-orge-poulet-legumes"]),
) -> PlatOut:
    """Le plat affiché sur la page /plats/:slug du site."""
    return PlatOut.model_validate(service.obtenir_par_slug(session, slug))


@router.get("/{plat_id}", summary="Détail d'un plat", response_model=PlatOut, responses=INTROUVABLE)
def obtenir(session: SessionDep, plat_id: int = ID) -> PlatOut:
    """Un plat par son identifiant."""
    return PlatOut.model_validate(service.obtenir(session, plat_id))


@router.post(
    "",
    summary="Ajouter un plat",
    response_model=PlatOut,
    status_code=status.HTTP_201_CREATED,
    responses={**ADMIN, **NOM_PRIS, **INVALIDE},
)
def creer(session: SessionDep, utilisateur: GestionnaireCatalogue, donnees: PlatIn) -> PlatOut:
    """Crée un plat. Ses valeurs nutritionnelles sont calculées à partir des ingrédients
    (grammes × valeurs pour 100 g de chaque aliment) ; l'adresse (slug) est faite à partir du nom. **Administrateurs et diététiciennes** ; un plat créé par une
    diététicienne porte son nom (`auteur`)."""
    return PlatOut.model_validate(service.creer(session, donnees, utilisateur))


@router.put(
    "/{plat_id}",
    summary="Modifier un plat",
    response_model=PlatOut,
    responses={**ADMIN, **INTROUVABLE, **NOM_PRIS, **INVALIDE},
)
def modifier(session: SessionDep, utilisateur: GestionnaireCatalogue, donnees: PlatIn, plat_id: int = ID) -> PlatOut:
    """Remplace un plat et recalcule ses valeurs nutritionnelles. L'adresse (slug) et l'auteur ne changent pas.
    **Administrateurs** (tous les plats) **et diététiciennes** (seulement les plats qu'elles ont créés)."""
    return PlatOut.model_validate(service.modifier(session, utilisateur, plat_id, donnees))


@router.delete(
    "/{plat_id}",
    summary="Supprimer un plat",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={**ADMIN, **INTROUVABLE, 409: {"model": ErreurOut, "description": "Le plat fait partie d'une commande à livrer."}},
)
def supprimer(session: SessionDep, utilisateur: GestionnaireCatalogue, plat_id: int = ID) -> None:
    """Supprime un plat et ses lignes d'ingrédients. Refusé tant qu'il figure dans une commande à livrer ;
    les commandes livrées ou annulées gardent leurs lignes (nom et prix), avec `plat_id` à `null`.
    **Administrateurs** (tous les plats) **et diététiciennes** (seulement les plats qu'elles ont créés)."""
    service.supprimer(session, utilisateur, plat_id)
