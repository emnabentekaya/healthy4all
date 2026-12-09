"""/api/plats: the meal catalogue. Thin router: validate, call the service, answer."""

from fastapi import APIRouter, Path, Query, status

from app.database import SessionDep
from app.security import AdminCourant
from app.schemas.commun import Creneau, ErreurOut, RegimeId
from app.schemas.plat import PlatIn, PlatOut
from app.services import plats as service

router = APIRouter(prefix="/plats", tags=["Plats"])

ID = Path(description="Identifiant du plat.", examples=[8])
# Writing to the catalogue is for administrators: 401 without a token, 403 with a client's token.
ADMIN = {
    401: {"model": ErreurOut, "description": "Jeton absent, invalide ou expiré."},
    403: {"model": ErreurOut, "description": "Réservé aux administrateurs."},
}
INTROUVABLE = {404: {"model": ErreurOut, "description": "Plat introuvable."}}
NOM_PRIS = {409: {"model": ErreurOut, "description": "Un plat porte déjà ce nom."}}
INVALIDE = {422: {"description": "Données invalides, aliment inconnu ou plus de 5 g de graisses saturées."}}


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
def creer(session: SessionDep, _admin: AdminCourant, donnees: PlatIn) -> PlatOut:
    """Crée un plat. Ses valeurs nutritionnelles sont calculées à partir des ingrédients
    (grammes × valeurs pour 100 g de chaque aliment) ; l'adresse (slug) est faite à partir du nom. **Administrateurs uniquement.**"""
    return PlatOut.model_validate(service.creer(session, donnees))


@router.put(
    "/{plat_id}",
    summary="Modifier un plat",
    response_model=PlatOut,
    responses={**ADMIN, **INTROUVABLE, **NOM_PRIS, **INVALIDE},
)
def modifier(session: SessionDep, _admin: AdminCourant, donnees: PlatIn, plat_id: int = ID) -> PlatOut:
    """Remplace un plat et recalcule ses valeurs nutritionnelles. L'adresse (slug) ne change pas. **Administrateurs uniquement.**"""
    return PlatOut.model_validate(service.modifier(session, plat_id, donnees))


@router.delete(
    "/{plat_id}",
    summary="Supprimer un plat",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={**ADMIN, **INTROUVABLE, 409: {"model": ErreurOut, "description": "Le plat fait partie d'une commande à livrer."}},
)
def supprimer(session: SessionDep, _admin: AdminCourant, plat_id: int = ID) -> None:
    """Supprime un plat et ses lignes d'ingrédients. Refusé tant qu'il figure dans une commande à livrer ;
    les commandes livrées ou annulées gardent leurs lignes (nom et prix), avec `plat_id` à `null`.
    **Administrateurs uniquement.**"""
    service.supprimer(session, plat_id)
