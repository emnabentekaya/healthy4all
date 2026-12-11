"""Schemas shared by several resources: nutrition values, error body, fixed lists."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

# Fixed lists, same values as the Angular models (plat.model.ts, aliment.model.ts, profil.model.ts).
Creneau = Literal["petit-dejeuner", "dejeuner", "diner", "collation"]
RegimeId = Literal["diabete-type-1", "diabete-type-2", "grossesse", "post-partum", "menopause"]
IndexGlycemique = Literal["bas", "moyen", "eleve"]
Allergene = Literal[
    "gluten", "lait", "œufs", "fruits à coque", "arachides", "poisson",
    "crustacés", "soja", "sésame", "céleri", "moutarde",
]
CategorieAliment = Literal[
    "legumes", "fruits", "viandes-poissons", "laitiers-oeufs", "cereales",
    "legumineuses", "noix-graines", "herbes-epices", "autres",
]
RoleIngredient = Literal["proteine", "glucide"]



class Macros(BaseModel):
    """Energy in kcal, everything else in grams."""

    calories: float = Field(ge=0)
    proteines: float = Field(ge=0)
    glucides: float = Field(ge=0)
    sucres: float = Field(ge=0)
    fibres: float = Field(ge=0)
    lipides: float = Field(ge=0)
    graisses_saturees: float = Field(ge=0)


class Micros(BaseModel):
    """Sodium, potassium, calcium, iron, magnesium and vitamin C in mg; folates and vitamin D in µg."""

    sodium: float = Field(ge=0)
    potassium: float = Field(ge=0)
    calcium: float = Field(ge=0)
    fer: float = Field(ge=0)
    magnesium: float = Field(ge=0)
    folates: float = Field(ge=0)
    vitamine_c: float = Field(ge=0)
    vitamine_d: float = Field(ge=0)


class Nutriments(BaseModel):
    macros: Macros
    micros: Micros


class ErreurOut(BaseModel):
    """Body of every error answer (400, 404, 409, 422 from a business rule)."""

    detail: str = Field(description="Message en français, prêt à afficher.", examples=["Aliment introuvable."])
    erreurs: list[str] = Field(
        default_factory=list,
        description="Chaque règle non respectée, quand il y en a plusieurs (commandes).",
        examples=[["Lundi, déjeuner : « Lablabi léger » contient gluten."]],
    )


class AuteurOut(BaseModel):
    """Who created a meal or a food: a dietitian. `null` in the answers for the house catalogue."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    prenom: str = Field(examples=["Nadia"])
    nom: str = Field(examples=["Trabelsi"])
