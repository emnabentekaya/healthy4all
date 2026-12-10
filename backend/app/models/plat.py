"""Tables `plat` and `plat_ingredient`: a meal and the lines of its recipe."""

from decimal import Decimal
from typing import Any, Optional

from sqlalchemy import JSON, Column, Numeric
from sqlmodel import Field, Relationship, SQLModel

from app.models.utilisateur import Utilisateur


class Plat(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    # Public URL (/plats/:slug): made from the name at creation, never changes.
    slug: str = Field(max_length=100, unique=True, index=True)
    nom: str = Field(max_length=80, unique=True)
    cuisine: str = Field(max_length=40)
    description: str = Field(max_length=400)
    # Dinars with millimes: an exact decimal, never a float, for money.
    prix: Decimal = Field(sa_column=Column(Numeric(8, 3), nullable=False))
    poids: int
    index_glycemique: str = Field(max_length=10)
    # Short lists always read and written whole: JSON columns (portable PostgreSQL / SQLite).
    creneaux: list[str] = Field(sa_column=Column(JSON, nullable=False))
    regimes: list[str] = Field(sa_column=Column(JSON, nullable=False))
    allergenes: list[str] = Field(default_factory=list, sa_column=Column(JSON, nullable=False))
    atouts: list[str] = Field(default_factory=list, sa_column=Column(JSON, nullable=False))
    # Calculated from the ingredients by services/nutrition.py and stored, so reading the
    # catalogue doesn't recalculate 51 meals. Recalculated when a food used by the meal changes.
    macros: dict[str, Any] = Field(sa_column=Column(JSON, nullable=False))
    micros: dict[str, Any] = Field(sa_column=Column(JSON, nullable=False))
    # The dietitian who created the meal, shown on its page. NULL = the house catalogue (created by
    # an administrator). Only its author or an administrator may change or delete it.
    # SET NULL: if her account is deleted, the meal stays and joins the house catalogue.
    auteur_id: int | None = Field(default=None, foreign_key="utilisateur.id", ondelete="SET NULL", index=True)
    auteur: Optional[Utilisateur] = Relationship()

    ingredients: list["PlatIngredient"] = Relationship(
        back_populates="plat",
        # Lines come back in recipe order; deleting the meal deletes its lines.
        sa_relationship_kwargs={"order_by": "PlatIngredient.position", "cascade": "all, delete-orphan"},
    )


class PlatIngredient(SQLModel, table=True):
    """One line of a recipe: a food and its weight. A real table (not JSON) so the database
    itself refuses to delete a food that a recipe still uses (foreign key with RESTRICT)."""

    __tablename__ = "plat_ingredient"

    id: int | None = Field(default=None, primary_key=True)
    plat_id: int = Field(foreign_key="plat.id", ondelete="CASCADE", index=True)
    aliment_id: str = Field(foreign_key="aliment.id", ondelete="RESTRICT", index=True)
    position: int
    nom: str = Field(max_length=80)
    grammes: float
    quantite: str | None = Field(default=None, max_length=30)
    role: str | None = Field(default=None, max_length=10)

    plat: Optional[Plat] = Relationship(back_populates="ingredients")
