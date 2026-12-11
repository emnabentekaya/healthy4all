"""What the API receives and returns for accounts and login."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

RoleCompte = Literal["client", "nutritionniste", "admin"]
StatutCompteOut = Literal["actif", "en_attente", "refuse"]


class InscriptionIn(BaseModel):
    """Patient sign-up: active at once, no validation."""

    email: EmailStr = Field(examples=["salma@example.tn"])
    mot_de_passe: str = Field(min_length=8, max_length=128, description="8 caractères au moins.")
    nom: str = Field(min_length=1, max_length=80, examples=["Ben Salah"])
    prenom: str = Field(min_length=1, max_length=80, examples=["Salma"])
    telephone: str | None = Field(default=None, max_length=30, examples=["+216 20 000 000"])
    adresse: str | None = Field(default=None, max_length=255, examples=["La Marsa, Tunis"])
    souhaite_suivi: bool = Field(
        default=False,
        description="Le patient souhaite être suivi par un diététicien, qui composera alors ses semaines.",
    )


class InscriptionNutritionnisteIn(BaseModel):
    """Dietitian sign-up: the account waits for an administrator's validation."""

    email: EmailStr = Field(examples=["nadia@cabinet.tn"])
    mot_de_passe: str = Field(min_length=8, max_length=128, description="8 caractères au moins.")
    nom: str = Field(min_length=1, max_length=80, examples=["Trabelsi"])
    prenom: str = Field(min_length=1, max_length=80, examples=["Nadia"])
    telephone: str = Field(min_length=6, max_length=30, examples=["+216 22 000 000"])
    adresse: str | None = Field(default=None, max_length=255, description="Adresse du cabinet.")
    numero_professionnel: str = Field(
        min_length=2, max_length=40,
        description="Numéro d'inscription professionnelle, vérifié par l'administrateur avant validation.",
        examples=["DT-2024-0153"],
    )


class CompteModifIn(BaseModel):
    """Changes to one's own account. The current password is always required: someone who finds an
    open session can't take the account over by changing its e-mail or password."""

    prenom: str = Field(min_length=1, max_length=80, examples=["Nadia"])
    nom: str = Field(min_length=1, max_length=80, examples=["Trabelsi"])
    email: EmailStr = Field(examples=["nadia@cabinet.tn"])
    telephone: str | None = Field(default=None, max_length=30, description="Obligatoire pour un diététicien.")
    adresse: str | None = Field(default=None, max_length=255, examples=["Cabinet, Lac 2, Tunis"])
    mot_de_passe_actuel: str = Field(min_length=1, max_length=128, description="Mot de passe actuel, pour confirmer.")
    nouveau_mot_de_passe: str | None = Field(
        default=None, min_length=8, max_length=128, description="Laisser vide pour garder le mot de passe actuel."
    )


class SuiviIn(BaseModel):
    souhaite_suivi: bool = Field(description="`true` : demander un suivi · `false` : le retirer (ou arrêter le suivi en cours).")


class UtilisateurOut(BaseModel):
    """An account, without the password hash."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    nom: str
    prenom: str
    telephone: str | None
    adresse: str | None
    role: RoleCompte
    statut: StatutCompteOut = Field(description="`en_attente` / `refuse` : diététicien pas (encore) validé.")
    numero_professionnel: str | None = Field(description="Diététiciens uniquement.")
    souhaite_suivi: bool = Field(description="Patients : a demandé un suivi par un diététicien.")
    nutritionniste_id: int | None = Field(description="Patients : le diététicien qui les suit, `null` sinon.")
    nutritionniste_nom: str | None = Field(default=None, description="Patients : prénom et nom de ce diététicien.")
    cree_le: datetime


class JetonOut(BaseModel):
    """OAuth2 answer (access_token, token_type), plus the account so Angular knows the role."""

    access_token: str
    token_type: str = "bearer"
    expire_dans: int = Field(description="Durée de validité du jeton, en secondes.", examples=[7200])
    utilisateur: UtilisateurOut
