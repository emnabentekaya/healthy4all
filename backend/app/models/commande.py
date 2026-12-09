"""Tables `commande` and `ligne_commande`: a client's ordered week and its meals."""

from datetime import date, datetime, timezone
from decimal import Decimal
from enum import StrEnum
from typing import Optional

from sqlalchemy import JSON, Column, DateTime, Numeric
from sqlmodel import Field, Relationship, SQLModel


class StatutCommande(StrEnum):
    """validee: placed, can still be changed or cancelled · livree: delivered (by an admin), read-only
    · annulee: cancelled by the client, read-only, can then be deleted."""

    VALIDEE = "validee"
    LIVREE = "livree"
    ANNULEE = "annulee"


class Commande(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    utilisateur_id: int = Field(foreign_key="utilisateur.id", ondelete="CASCADE", index=True)
    regime_id: str = Field(max_length=40)
    # Budget and allergens the order was checked against, kept so a change is checked the same way.
    budget: Decimal = Field(sa_column=Column(Numeric(8, 3), nullable=False))
    allergenes_exclus: list[str] = Field(default_factory=list, sa_column=Column(JSON, nullable=False))
    # Monday of the delivered week.
    semaine_du: date
    statut: str = Field(default=StatutCommande.VALIDEE, max_length=10, index=True)
    # Calculated by the server from the lines, in exact decimals (millimes), never sent by the client.
    total: Decimal = Field(sa_column=Column(Numeric(9, 3), nullable=False))
    cree_le: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc), sa_type=DateTime(timezone=True)
    )
    modifie_le: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))

    lignes: list["LigneCommande"] = Relationship(
        back_populates="commande",
        # Lines come back in the order they were saved; deleting the order deletes its lines.
        sa_relationship_kwargs={"order_by": "LigneCommande.id", "cascade": "all, delete-orphan"},
    )


class LigneCommande(SQLModel, table=True):
    """One meal of the week: day, slot, meal, unit price and quantity."""

    __tablename__ = "ligne_commande"

    id: int | None = Field(default=None, primary_key=True)
    commande_id: int = Field(foreign_key="commande.id", ondelete="CASCADE", index=True)
    # 0 = Monday … 6 = Sunday.
    jour: int
    creneau: str = Field(max_length=20)
    # Becomes NULL if an admin later deletes the meal: the line, its price and the total stay.
    plat_id: int | None = Field(default=None, foreign_key="plat.id", ondelete="SET NULL", index=True)
    # Name and price when ordered, so the order still reads right if the meal changes or disappears.
    nom_plat: str = Field(max_length=80)
    prix_unitaire: Decimal = Field(sa_column=Column(Numeric(8, 3), nullable=False))
    quantite: int

    commande: Optional[Commande] = Relationship(back_populates="lignes")
