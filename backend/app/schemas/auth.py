"""What the API receives and returns for accounts and login."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class InscriptionIn(BaseModel):
    email: EmailStr = Field(examples=["salma@example.tn"])
    mot_de_passe: str = Field(min_length=8, max_length=128, description="8 caractères au moins.")
    nom: str = Field(min_length=1, max_length=80, examples=["Ben Salah"])
    prenom: str = Field(min_length=1, max_length=80, examples=["Salma"])
    telephone: str | None = Field(default=None, max_length=30, examples=["+216 20 000 000"])
    adresse: str | None = Field(default=None, max_length=255, examples=["La Marsa, Tunis"])


class UtilisateurOut(BaseModel):
    """An account, without the password hash."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    nom: str
    prenom: str
    telephone: str | None
    adresse: str | None
    role: str = Field(description="`client` ou `admin`.")
    cree_le: datetime


class JetonOut(BaseModel):
    """OAuth2 answer (access_token, token_type), plus the account so Angular knows the role."""

    access_token: str
    token_type: str = "bearer"
    expire_dans: int = Field(description="Durée de validité du jeton, en secondes.", examples=[7200])
    utilisateur: UtilisateurOut
