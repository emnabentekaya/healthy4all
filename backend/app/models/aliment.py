"""Table `aliment`: a food and its nutrition values per 100 g."""

from typing import Any, Optional

from sqlalchemy import JSON, Column
from sqlmodel import Field, Relationship, SQLModel

from app.models.utilisateur import Utilisateur


class Aliment(SQLModel, table=True):
    # Readable id made from the name ("blanc-poulet"); never changes, recipes point to it.
    id: str = Field(primary_key=True, max_length=80)
    nom: str = Field(max_length=60, unique=True)
    categorie: str = Field(max_length=30)
    # Dislike families ("pain", "ail"…): a list read and written whole, so a JSON column.
    familles: list[str] = Field(default_factory=list, sa_column=Column(JSON, nullable=False))
    # {"macros": {...7 values}, "micros": {...8 values}}, same shape as the API and Angular.
    pour100g: dict[str, Any] = Field(sa_column=Column(JSON, nullable=False))
    # The dietitian who added the food; NULL = a base food of the catalogue (administrators).
    # Only its author or an administrator may change or delete it.
    auteur_id: int | None = Field(default=None, foreign_key="utilisateur.id", ondelete="SET NULL", index=True)
    auteur: Optional[Utilisateur] = Relationship()
