"""Table `utilisateur`: an account (client or administrator)."""

from datetime import datetime, timezone
from enum import StrEnum

from sqlalchemy import DateTime
from sqlmodel import Field, SQLModel


class Role(StrEnum):
    CLIENT = "client"
    ADMIN = "admin"


class Utilisateur(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    # Stored in lower case, so "Salma@Mail.tn" and "salma@mail.tn" are the same account.
    email: str = Field(max_length=255, unique=True, index=True)
    nom: str = Field(max_length=80)
    prenom: str = Field(max_length=80)
    # Only the Argon2 hash is stored, never the password itself.
    mot_de_passe_hash: str = Field(max_length=255)
    telephone: str | None = Field(default=None, max_length=30)
    adresse: str | None = Field(default=None, max_length=255)
    role: str = Field(default=Role.CLIENT, max_length=10)
    cree_le: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc), sa_type=DateTime(timezone=True)
    )
