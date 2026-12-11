"""/api/auth: sign up (patient or dietitian), log in, current account, follow-up request.
Thin router: validate, call the service, answer."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm

from app.config import parametres
from app.database import SessionDep
from app.models import StatutCompte
from app.schemas.auth import CompteModifIn, InscriptionIn, InscriptionNutritionnisteIn, JetonOut, SuiviIn, UtilisateurOut
from app.schemas.commun import ErreurOut
from app.security import UtilisateurCourant, creer_jeton, message_statut
from app.services import utilisateurs as service

router = APIRouter(prefix="/auth", tags=["Authentification"])


@router.post(
    "/inscription",
    summary="Créer un compte patient",
    response_model=UtilisateurOut,
    status_code=status.HTTP_201_CREATED,
    responses={409: {"model": ErreurOut, "description": "Un compte existe déjà avec cet e-mail."}},
)
def inscription(session: SessionDep, donnees: InscriptionIn) -> UtilisateurOut:
    """Crée un compte patient (rôle `client`), utilisable tout de suite, sans validation.
    Avec `souhaite_suivi: true`, le patient apparaît dans les demandes de suivi des diététiciens ;
    sinon il compose lui-même ses semaines. Le mot de passe est haché (Argon2) et n'est jamais renvoyé.
    Les comptes administrateurs ne se créent pas ici : ils viennent de `seed.py`."""
    return service.vers_out(session, service.inscrire(session, donnees))


@router.post(
    "/inscription-nutritionniste",
    summary="Créer un compte diététicien",
    response_model=UtilisateurOut,
    status_code=status.HTTP_201_CREATED,
    responses={409: {"model": ErreurOut, "description": "Un compte existe déjà avec cet e-mail."}},
)
def inscription_nutritionniste(session: SessionDep, donnees: InscriptionNutritionnisteIn) -> UtilisateurOut:
    """Crée un compte diététicien au statut `en_attente`. La connexion est refusée (403) tant qu'un
    administrateur n'a pas vérifié le numéro professionnel et validé le compte."""
    return service.vers_out(session, service.inscrire_nutritionniste(session, donnees))


@router.post(
    "/connexion",
    summary="Se connecter",
    response_model=JetonOut,
    responses={
        401: {"model": ErreurOut, "description": "E-mail ou mot de passe incorrect."},
        403: {"model": ErreurOut, "description": "Compte de diététicien en attente de validation, ou refusé."},
    },
)
def connexion(session: SessionDep, formulaire: Annotated[OAuth2PasswordRequestForm, Depends()]) -> JetonOut:
    """Formulaire OAuth2 (`application/x-www-form-urlencoded`) : `username` = l'e-mail, `password` = le mot de passe.
    Renvoie un jeton JWT à envoyer ensuite dans l'en-tête `Authorization: Bearer <jeton>`.
    C'est cette route qu'utilise le bouton **Authorize** de Swagger UI."""
    utilisateur = service.authentifier(session, formulaire.username, formulaire.password)
    if utilisateur is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="E-mail ou mot de passe incorrect.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    # Checked after the password, so the message only tells the account's owner about its status.
    if utilisateur.statut != StatutCompte.ACTIF:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=message_statut(utilisateur))
    return JetonOut(
        access_token=creer_jeton(utilisateur),
        expire_dans=parametres().jwt_duree_minutes * 60,
        utilisateur=service.vers_out(session, utilisateur),
    )


@router.get(
    "/moi",
    summary="Mon compte",
    response_model=UtilisateurOut,
    responses={401: {"model": ErreurOut, "description": "Jeton absent, invalide ou expiré."}},
)
def moi(session: SessionDep, utilisateur: UtilisateurCourant) -> UtilisateurOut:
    """Le compte correspondant au jeton envoyé (avec, pour un patient suivi, le nom de son diététicien)."""
    return service.vers_out(session, utilisateur)


@router.put(
    "/moi",
    summary="Modifier mon compte",
    response_model=UtilisateurOut,
    responses={
        401: {"model": ErreurOut, "description": "Jeton absent, invalide ou expiré."},
        403: {"model": ErreurOut, "description": "Mot de passe actuel incorrect."},
        409: {"model": ErreurOut, "description": "Un autre compte utilise déjà cet e-mail."},
        422: {"model": ErreurOut, "description": "Données invalides (téléphone manquant pour un diététicien, mot de passe trop court…)."},
    },
)
def modifier_moi(session: SessionDep, utilisateur: UtilisateurCourant, donnees: CompteModifIn) -> UtilisateurOut:
    """Change le prénom, le nom, l'e-mail, le téléphone, l'adresse et, si `nouveau_mot_de_passe` est rempli,
    le mot de passe du compte connecté. Le mot de passe actuel est demandé à chaque fois. Le rôle, le statut
    et le numéro professionnel ne changent pas ici. Le jeton reste valable après un changement d'e-mail."""
    return service.vers_out(session, service.modifier_compte(session, utilisateur, donnees))


@router.put(
    "/moi/suivi",
    summary="Demander ou retirer un suivi par un diététicien",
    response_model=UtilisateurOut,
    responses={
        401: {"model": ErreurOut, "description": "Jeton absent, invalide ou expiré."},
        403: {"model": ErreurOut, "description": "Le compte n'est pas un compte patient."},
    },
)
def changer_suivi(session: SessionDep, utilisateur: UtilisateurCourant, donnees: SuiviIn) -> UtilisateurOut:
    """`true` : le patient apparaît dans les demandes de suivi des diététiciens.
    `false` : la demande est retirée ; si un diététicien le suivait, le suivi s'arrête, ses semaines
    pas encore livrées sont annulées et le patient compose de nouveau lui-même ses semaines."""
    return service.vers_out(session, service.changer_suivi(session, utilisateur, donnees.souhaite_suivi))
