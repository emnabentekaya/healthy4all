"""/api/auth: sign up, log in, current account. Thin router: validate, call the service, answer."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm

from app.config import parametres
from app.database import SessionDep
from app.schemas.auth import InscriptionIn, JetonOut, UtilisateurOut
from app.schemas.commun import ErreurOut
from app.security import UtilisateurCourant, creer_jeton
from app.services import utilisateurs as service

router = APIRouter(prefix="/auth", tags=["Authentification"])


@router.post(
    "/inscription",
    summary="Créer un compte client",
    response_model=UtilisateurOut,
    status_code=status.HTTP_201_CREATED,
    responses={409: {"model": ErreurOut, "description": "Un compte existe déjà avec cet e-mail."}},
)
def inscription(session: SessionDep, donnees: InscriptionIn) -> UtilisateurOut:
    """Crée un compte avec le rôle `client`. Le mot de passe est haché (Argon2) et n'est jamais renvoyé.
    Les comptes administrateurs ne se créent pas ici : ils viennent de `seed.py`."""
    return UtilisateurOut.model_validate(service.inscrire(session, donnees))


@router.post(
    "/connexion",
    summary="Se connecter",
    response_model=JetonOut,
    responses={401: {"model": ErreurOut, "description": "E-mail ou mot de passe incorrect."}},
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
    return JetonOut(
        access_token=creer_jeton(utilisateur),
        expire_dans=parametres().jwt_duree_minutes * 60,
        utilisateur=UtilisateurOut.model_validate(utilisateur),
    )


@router.get(
    "/moi",
    summary="Mon compte",
    response_model=UtilisateurOut,
    responses={401: {"model": ErreurOut, "description": "Jeton absent, invalide ou expiré."}},
)
def moi(utilisateur: UtilisateurCourant) -> UtilisateurOut:
    """Le compte correspondant au jeton envoyé."""
    return UtilisateurOut.model_validate(utilisateur)
