"""What the API receives and returns for a meal."""

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.schemas.commun import Allergene, AuteurOut, Creneau, IndexGlycemique, Macros, Micros, RegimeId, RoleIngredient


class IngredientIn(BaseModel):
    aliment_id: str = Field(description="Id d'un aliment existant.", examples=["blanc-poulet"])
    nom: str = Field(min_length=1, max_length=80, description="Nom affiché.", examples=["Blanc de poulet grillé"])
    grammes: float = Field(gt=0, le=2000, description="Poids utilisé pour le calcul.", examples=[120])
    quantite: str | None = Field(default=None, max_length=30, description="Mesure affichée à la place des grammes.",
                                 examples=["1 c. à café"])
    role: RoleIngredient | None = Field(default=None, description="Protéine ou glucide principal (portion ajustable).")


class IngredientOut(IngredientIn):
    model_config = ConfigDict(from_attributes=True)


class PlatIn(BaseModel):
    """Body of POST and PUT /api/plats. Macros and micros are never sent: the API calculates them."""

    nom: str = Field(min_length=1, max_length=80, examples=["Bol de poulet, riz complet et brocolis"])
    cuisine: str = Field(min_length=1, max_length=40, examples=["Healthy"])
    description: str = Field(min_length=20, max_length=400)
    prix: float = Field(ge=0.5, le=100, description="Prix en dinars (3 décimales au plus).", examples=[12.5])
    poids: int = Field(ge=20, le=2000, description="Poids de la portion en grammes.")
    index_glycemique: IndexGlycemique
    creneaux: list[Creneau] = Field(min_length=1)
    regimes: list[RegimeId] = Field(min_length=1)
    allergenes: list[Allergene] = Field(default_factory=list)
    atouts: list[str] = Field(min_length=1, max_length=10)
    ingredients: list[IngredientIn] = Field(min_length=1, max_length=40)

    @field_validator("prix")
    @classmethod
    def millimes(cls, prix: float) -> float:
        if abs(round(prix * 1000) - prix * 1000) > 1e-6:
            raise ValueError("Le prix a 3 décimales au plus (millimes).")
        return prix

    @field_validator("creneaux", "regimes", "allergenes")
    @classmethod
    def sans_doublon(cls, valeurs: list[str]) -> list[str]:
        return list(dict.fromkeys(valeurs))

    @model_validator(mode="after")
    def un_role_de_chaque(self) -> "PlatIn":
        for role in ("proteine", "glucide"):
            if sum(1 for i in self.ingredients if i.role == role) > 1:
                raise ValueError("Un plat a au plus une protéine principale et un glucide principal.")
        return self


class PlatOut(PlatIn):
    model_config = ConfigDict(from_attributes=True)

    id: int
    slug: str = Field(description="Adresse publique du plat (/plats/:slug) ; ne change jamais.")
    ingredients: list[IngredientOut]
    macros: Macros = Field(description="Calculées à partir des ingrédients.")
    micros: Micros = Field(description="Calculées à partir des ingrédients.")
    auteur: AuteurOut | None = Field(
        default=None, description="La diététicienne qui a créé le plat ; `null` pour le catalogue de la maison."
    )
