"""Table `dossier_patient`: the medical file a dietitian fills in when taking a client in charge."""

from datetime import datetime, timezone

from sqlalchemy import JSON, Column, DateTime
from sqlmodel import Field, SQLModel


class DossierPatient(SQLModel, table=True):
    __tablename__ = "dossier_patient"

    # One file per client: the account id is the key. Deleting the account deletes the file.
    utilisateur_id: int = Field(foreign_key="utilisateur.id", ondelete="CASCADE", primary_key=True)
    sexe: str = Field(max_length=10)
    age: int
    taille: int  # cm
    poids: float  # kg
    activite: str = Field(max_length=20)
    # Diets that apply (a meal must suit all of them), allergens and disliked foods: lists read and
    # written whole, so JSON columns like the other lists of the project.
    regimes: list[str] = Field(sa_column=Column(JSON, nullable=False))
    notes: str = Field(default="", max_length=500)
    allergenes: list[str] = Field(default_factory=list, sa_column=Column(JSON, nullable=False))
    aliments_exclus: list[str] = Field(default_factory=list, sa_column=Column(JSON, nullable=False))
    # Daily targets {calories, proteines, glucides, lipides}.
    objectifs: dict = Field(sa_column=Column(JSON, nullable=False))
    cree_le: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc), sa_type=DateTime(timezone=True)
    )
    modifie_le: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))
