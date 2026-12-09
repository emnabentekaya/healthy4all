"""What the API receives and returns for an order (a week of meals)."""

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.commun import Allergene, Creneau, RegimeId

Statut = Literal["validee", "livree", "annulee"]


class LigneIn(BaseModel):
    jour: int = Field(ge=0, le=6, description="0 = lundi … 6 = dimanche.")
    creneau: Creneau
    plat_id: int = Field(gt=0, examples=[8])
    quantite: int = Field(default=1, ge=1, le=20)


class CommandeIn(BaseModel):
    """Body of POST and PUT /api/commandes. No price is sent: the server takes each meal's price
    from the catalogue and calculates the total itself, so a client can't change what they pay."""

    regime_id: RegimeId
    budget: float = Field(ge=20, le=1500, description="Budget de la semaine en dinars (20 à 1500).", examples=[120])
    allergenes_exclus: list[Allergene] = Field(default_factory=list)
    lignes: list[LigneIn] = Field(
        max_length=200, description="Les plats de la semaine. Le même plat au même créneau du même jour est regroupé (quantité)."
    )

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "regime_id": "grossesse",
                "budget": 120,
                "allergenes_exclus": ["poisson"],
                "lignes": [
                    {"jour": 0, "creneau": "petit-dejeuner", "plat_id": 2, "quantite": 1},
                    {"jour": 0, "creneau": "dejeuner", "plat_id": 8, "quantite": 2},
                ],
            }
        }
    )

    @field_validator("budget")
    @classmethod
    def millimes(cls, budget: float) -> float:
        # Same rule as budgetValidator in Angular.
        if abs(round(budget * 1000) - budget * 1000) > 1e-6:
            raise ValueError("Le budget a 3 décimales au plus (millimes).")
        return budget

    @field_validator("allergenes_exclus")
    @classmethod
    def sans_doublon(cls, valeurs: list[str]) -> list[str]:
        return list(dict.fromkeys(valeurs))


class LigneOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    jour: int
    creneau: str
    plat_id: int | None = Field(description="`null` si le plat a été retiré du catalogue depuis.")
    nom_plat: str = Field(description="Nom du plat au moment de la commande.")
    prix_unitaire: float = Field(description="Prix au moment de la commande.")
    quantite: int
    proteine: float | None = Field(description="Semaines d'une diététicienne : grammes de la protéine principale (`null` = standard).")
    glucide: float | None = Field(description="Semaines d'une diététicienne : grammes du féculent principal (`null` = standard).")


class CommandeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    utilisateur_id: int
    nutritionniste_id: int | None = Field(description="La diététicienne qui a composé cette semaine, `null` si c'est le client.")
    regimes: list[str] = Field(description="Régimes vérifiés : celui choisi par le client, ou tous ceux du dossier du patient.")
    budget: float | None = Field(description="`null` pour une semaine composée par une diététicienne (pas de budget).")
    allergenes_exclus: list[str]
    semaine_du: date = Field(description="Lundi de la semaine livrée.")
    statut: Statut
    total: float = Field(description="Calculé par le serveur.")
    cree_le: datetime
    modifie_le: datetime | None
    lignes: list[LigneOut]
