"""Accounts: sign-up (unique e-mail) and checking a password."""

from sqlmodel import Session, select

from app.models import Role, Utilisateur
from app.schemas.auth import InscriptionIn
from app.security import hacher_mot_de_passe, verifier_mot_de_passe
from app.services.erreurs import Conflit


def inscrire(session: Session, donnees: InscriptionIn, role: Role = Role.CLIENT) -> Utilisateur:
    """The public sign-up route always creates a client; administrators only come from seed.py."""
    email = donnees.email.lower()
    if session.exec(select(Utilisateur).where(Utilisateur.email == email)).first():
        raise Conflit("Un compte existe déjà avec cet e-mail.")
    utilisateur = Utilisateur(
        **donnees.model_dump(exclude={"email", "mot_de_passe"}),
        email=email,
        mot_de_passe_hash=hacher_mot_de_passe(donnees.mot_de_passe),
        role=role,
    )
    session.add(utilisateur)
    session.commit()
    session.refresh(utilisateur)
    return utilisateur


def authentifier(session: Session, email: str, mot_de_passe: str) -> Utilisateur | None:
    """The account if the e-mail and password match, otherwise None. The caller says only
    "e-mail ou mot de passe incorrect", never which one, so nobody can test which e-mails exist."""
    utilisateur = session.exec(select(Utilisateur).where(Utilisateur.email == email.lower())).first()
    if utilisateur is None or not verifier_mot_de_passe(mot_de_passe, utilisateur.mot_de_passe_hash):
        return None
    return utilisateur
