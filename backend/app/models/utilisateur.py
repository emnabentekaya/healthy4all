"""Table `utilisateur`: an account (client, dietitian or administrator)."""

from datetime import datetime, timezone
from enum import StrEnum

from sqlalchemy import DateTime
from sqlmodel import Field, SQLModel


class Role(StrEnum):
    # A client is also a "patient" once a dietitian follows them: same account, same orders.
    CLIENT = "client"
    NUTRITIONNISTE = "nutritionniste"
    ADMIN = "admin"


class StatutCompte(StrEnum):
    """actif: can log in · en_attente: a dietitian not yet checked by an admin · refuse: rejected.
    Clients and admins are always actif; only dietitians go through validation."""

    ACTIF = "actif"
    EN_ATTENTE = "en_attente"
    REFUSE = "refuse"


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
    role: str = Field(default=Role.CLIENT, max_length=20)
    statut: str = Field(default=StatutCompte.ACTIF, max_length=12, index=True)
    # Dietitians: professional registration number, so an admin can check it before validating.
    numero_professionnel: str | None = Field(default=None, max_length=40)
    # Clients: they asked to be followed by a dietitian (dietitians only see these clients).
    souhaite_suivi: bool = Field(default=False)
    # Clients: the dietitian who took them in charge; NULL = they compose their own weeks.
    # SET NULL: if the dietitian's account is deleted, the client simply goes back to composing.
    nutritionniste_id: int | None = Field(
        default=None, foreign_key="utilisateur.id", ondelete="SET NULL", index=True
    )
    cree_le: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc), sa_type=DateTime(timezone=True)
    )
