"""Password hashing, JWT tokens and the dependencies that protect routes by role.

A route asks for `utilisateur: UtilisateurCourant` (any logged-in user), `NutritionnisteCourant`
(validated dietitians), `AdminCourant` (administrators) or `GestionnaireCatalogue` (either); FastAPI runs the check before the route
and answers 401 or 403 itself.
"""

from datetime import datetime, timedelta, timezone
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from pwdlib import PasswordHash

from app.config import parametres
from app.database import SessionDep
from app.models import Role, StatutCompte, Utilisateur

# Argon2id with pwdlib's recommended settings: slow on purpose and salted, so a stolen hash
# can't be reversed with precomputed tables.
hacheur = PasswordHash.recommended()

# Reads "Authorization: Bearer <token>". tokenUrl tells Swagger UI's "Authorize" button where to log in.
schema_oauth2 = OAuth2PasswordBearer(tokenUrl="/api/auth/connexion")


def hacher_mot_de_passe(mot_de_passe: str) -> str:
    return hacheur.hash(mot_de_passe)


def verifier_mot_de_passe(mot_de_passe: str, empreinte: str) -> bool:
    return hacheur.verify(mot_de_passe, empreinte)


def creer_jeton(utilisateur: Utilisateur) -> str:
    """Signed token: the user id (`sub`), the role and an expiry date. Nothing secret inside:
    anyone can read it, but only the server can sign one, so it can't be forged or changed."""
    p = parametres()
    contenu = {
        "sub": str(utilisateur.id),
        "role": utilisateur.role,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=p.jwt_duree_minutes),
    }
    return jwt.encode(contenu, p.jwt_secret, algorithm=p.jwt_algorithme)


def utilisateur_courant(jeton: Annotated[str, Depends(schema_oauth2)], session: SessionDep) -> Utilisateur:
    """The user of the token; 401 if it is missing, badly signed, expired, or the account is gone."""
    refus = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Connexion requise : jeton absent, invalide ou expiré.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    p = parametres()
    try:
        contenu = jwt.decode(jeton, p.jwt_secret, algorithms=[p.jwt_algorithme])
        utilisateur = session.get(Utilisateur, int(contenu["sub"]))
    except (jwt.InvalidTokenError, KeyError, ValueError):
        raise refus
    if utilisateur is None:
        raise refus
    # A dietitian put back on hold or refused after logging in loses access at once.
    if utilisateur.statut != StatutCompte.ACTIF:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=message_statut(utilisateur))
    return utilisateur


def message_statut(utilisateur: Utilisateur) -> str:
    """Why an account that isn't active can't be used (shown on the login page)."""
    if utilisateur.statut == StatutCompte.EN_ATTENTE:
        return "Votre compte de diététicienne est en attente de validation par un administrateur."
    return "Votre demande de compte de diététicienne a été refusée. Contactez-nous pour en savoir plus."


def exiger_admin(utilisateur: Annotated[Utilisateur, Depends(utilisateur_courant)]) -> Utilisateur:
    """403 if the logged-in user is not an administrator."""
    if utilisateur.role != Role.ADMIN:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Action réservée aux administrateurs.")
    return utilisateur


def exiger_nutritionniste(utilisateur: Annotated[Utilisateur, Depends(utilisateur_courant)]) -> Utilisateur:
    """403 if the logged-in user is not a dietitian (validation is already checked above)."""
    if utilisateur.role != Role.NUTRITIONNISTE:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Action réservée aux diététiciennes.")
    return utilisateur


def exiger_gestion_catalogue(utilisateur: Annotated[Utilisateur, Depends(utilisateur_courant)]) -> Utilisateur:
    """403 unless an administrator or a dietitian: both may add meals and foods. Which ones a
    dietitian may then change (only her own) is a business rule, checked in the services."""
    if utilisateur.role not in (Role.ADMIN, Role.NUTRITIONNISTE):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Action réservée aux administrateurs et aux diététiciennes.",
        )
    return utilisateur


UtilisateurCourant = Annotated[Utilisateur, Depends(utilisateur_courant)]
AdminCourant = Annotated[Utilisateur, Depends(exiger_admin)]
NutritionnisteCourant = Annotated[Utilisateur, Depends(exiger_nutritionniste)]
GestionnaireCatalogue = Annotated[Utilisateur, Depends(exiger_gestion_catalogue)]
