"""What the API receives and returns for the patients a dietitian follows and the weeks she composes."""

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.schemas.commun import Allergene, Creneau, RegimeId

Sexe = Literal["femme", "homme"]
NiveauActivite = Literal["sedentaire", "leger", "modere", "actif"]


class Objectifs(BaseModel):
    """Daily targets: energy in kcal, macros in grams (same limits as the Angular patient form)."""

    calories: int = Field(ge=1000, le=4500, examples=[1800])
    proteines: int = Field(ge=30, le=300, examples=[80])
    glucides: int = Field(ge=50, le=600, examples=[200])
    lipides: int = Field(ge=20, le=250, examples=[70])

    @model_validator(mode="after")
    def coherents(self) -> "Objectifs":
        # Same rule as objectifsValidator in Angular: 4 kcal per g of protein or carbs, 9 per g of fat,
        # the macros must give the typed energy to within 10 %.
        energie = 4 * self.proteines + 4 * self.glucides + 9 * self.lipides
        if abs(energie - self.calories) > 0.1 * self.calories:
            raise ValueError(
                f"Les macronutriments donnent {energie} kcal, à plus de 10 % des {self.calories} kcal indiquées."
            )
        return self


class DossierIn(BaseModel):
    """The patient's file, filled in by the dietitian (the name and contact come from the account)."""

    sexe: Sexe
    age: int = Field(ge=16, le=110, examples=[34])
    taille: int = Field(ge=120, le=230, description="En cm.", examples=[165])
    poids: float = Field(ge=30, le=300, description="En kg.", examples=[72.5])
    activite: NiveauActivite
    regimes: list[RegimeId] = Field(min_length=1, description="Un plat doit convenir à tous ces régimes.")
    notes: str = Field(default="", max_length=500, description="Autres pathologies, traitements, remarques.")
    allergenes: list[Allergene] = Field(default_factory=list)
    aliments_exclus: list[str] = Field(default_factory=list, description="Familles d'aliments que le patient n'aime pas.")
    objectifs: Objectifs

    @field_validator("regimes", "allergenes", "aliments_exclus")
    @classmethod
    def sans_doublon(cls, valeurs: list[str]) -> list[str]:
        return list(dict.fromkeys(valeurs))


class DossierOut(DossierIn):
    model_config = ConfigDict(from_attributes=True)

    cree_le: datetime
    modifie_le: datetime | None


class PatientOut(BaseModel):
    """A patient: their account (name, contact) and, once taken in charge, their file."""

    id: int = Field(description="Identifiant du compte du patient.")
    email: str
    nom: str
    prenom: str
    telephone: str | None
    adresse: str | None
    inscrit_le: datetime
    dossier: DossierOut | None = Field(description="`null` pour une demande de suivi pas encore prise en charge.")


class LigneProgrammeIn(BaseModel):
    jour: int = Field(ge=0, le=6, description="0 = lundi … 6 = dimanche.")
    creneau: Creneau
    plat_id: int = Field(gt=0, examples=[8])
    proteine: float | None = Field(
        default=None, gt=0, description="Grammes de la protéine principale pour ce patient (`null` = portion standard)."
    )
    glucide: float | None = Field(
        default=None, gt=0, description="Grammes du féculent principal pour ce patient (`null` = portion standard)."
    )


class ProgrammeIn(BaseModel):
    """A week composed by the dietitian. Saving it orders it for the patient: no budget, no price sent."""

    semaine_du: date = Field(description="Lundi de la semaine, parmi les 4 prochains.", examples=["2026-12-14"])
    lignes: list[LigneProgrammeIn] = Field(
        max_length=200, description="Un même plat au plus une fois par créneau et par jour (on agrandit la portion, pas la quantité)."
    )
