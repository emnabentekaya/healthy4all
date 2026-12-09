"""SQLModel tables (database). Importing this package registers every table in SQLModel.metadata,
which Alembic reads to generate migrations."""

from app.models.aliment import Aliment
from app.models.commande import Commande, LigneCommande, StatutCommande
from app.models.dossier import DossierPatient
from app.models.plat import Plat, PlatIngredient
from app.models.utilisateur import Role, StatutCompte, Utilisateur

__all__ = [
    "Aliment", "Commande", "DossierPatient", "LigneCommande", "Plat", "PlatIngredient",
    "Role", "StatutCommande", "StatutCompte", "Utilisateur",
]
