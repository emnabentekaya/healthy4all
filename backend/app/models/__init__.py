"""SQLModel tables (database). Importing this package registers every table in SQLModel.metadata,
which Alembic reads to generate migrations."""

from app.models.aliment import Aliment
from app.models.plat import Plat, PlatIngredient

__all__ = ["Aliment", "Plat", "PlatIngredient"]
