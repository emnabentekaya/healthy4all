"""/api/nutritionnistes: the administrator checks dietitian accounts (validate or refuse)."""

from fastapi import APIRouter, Path, Query

from app.database import SessionDep
from app.models import StatutCompte
from app.schemas.auth import StatutCompteOut, UtilisateurOut
from app.schemas.commun import ErreurOut
from app.security import AdminCourant
from app.services import utilisateurs as service

router = APIRouter(prefix="/nutritionnistes", tags=["Diététiciennes"])

ERREURS_ADMIN = {
    401: {"model": ErreurOut, "description": "Jeton absent, invalide ou expiré."},
    403: {"model": ErreurOut, "description": "Action réservée aux administrateurs."},
}
COMPTE_ID = Path(description="Identifiant du compte de la diététicienne.", examples=[3])


@router.get("", summary="Lister les comptes de diététiciennes", response_model=list[UtilisateurOut], responses=ERREURS_ADMIN)
def lister(
    session: SessionDep,
    _admin: AdminCourant,
    statut: StatutCompteOut | None = Query(default=None, description="Filtrer par statut, par exemple `en_attente`."),
) -> list[UtilisateurOut]:
    """Les comptes en attente d'abord, puis par nom."""
    comptes = service.lister_nutritionnistes(session, StatutCompte(statut) if statut else None)
    return [service.vers_out(session, c) for c in comptes]


@router.post(
    "/{compte_id}/validation",
    summary="Valider une diététicienne",
    response_model=UtilisateurOut,
    responses={**ERREURS_ADMIN, 404: {"model": ErreurOut, "description": "Diététicienne introuvable."}},
)
def valider(session: SessionDep, _admin: AdminCourant, compte_id: int = COMPTE_ID) -> UtilisateurOut:
    """Le compte passe au statut `actif` : la diététicienne peut se connecter et prendre des patients en charge."""
    return service.vers_out(session, service.changer_statut_nutritionniste(session, compte_id, StatutCompte.ACTIF))


@router.post(
    "/{compte_id}/refus",
    summary="Refuser une diététicienne",
    response_model=UtilisateurOut,
    responses={**ERREURS_ADMIN, 404: {"model": ErreurOut, "description": "Diététicienne introuvable."}},
)
def refuser(session: SessionDep, _admin: AdminCourant, compte_id: int = COMPTE_ID) -> UtilisateurOut:
    """Le compte passe au statut `refuse` : la connexion est refusée. Si la diététicienne suivait déjà des
    patients, leur suivi s'arrête et leurs semaines pas encore livrées sont annulées."""
    return service.vers_out(session, service.changer_statut_nutritionniste(session, compte_id, StatutCompte.REFUSE))
