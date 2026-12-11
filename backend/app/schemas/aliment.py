"""What the API receives and returns for a food."""

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.commun import AuteurOut, CategorieAliment, Nutriments


class AlimentIn(BaseModel):
    """Body of POST and PUT /api/aliments. The id is made by the API from the name."""

    nom: str = Field(min_length=1, max_length=60, description="Précisez l'état pesé : cuit, cru, sec…",
                     examples=["Lentilles corail cuites"])
    categorie: CategorieAliment
    familles: list[str] = Field(default_factory=list, max_length=10,
                                description="Familles « je n'aime pas » (ex. ail, pain).", examples=[["lentille"]])
    pour100g: Nutriments = Field(description="Valeurs pour 100 g, telles que l'aliment est pesé dans les recettes.")

    @model_validator(mode="after")
    def coherence(self) -> "AlimentIn":
        """Same checks as Angular's pour100gValidator, enforced again here (the API owns the data)."""
        m = self.pour100g.macros
        if m.sucres > m.glucides:
            raise ValueError("Les sucres font partie des glucides : ils ne peuvent pas être plus élevés.")
        if m.graisses_saturees > m.lipides:
            raise ValueError("Les graisses saturées font partie des lipides : elles ne peuvent pas être plus élevées.")
        if m.proteines + m.glucides + m.fibres + m.lipides > 100:
            raise ValueError("Protéines, glucides, fibres et lipides dépassent 100 g pour 100 g d'aliment.")
        if m.calories > 900:
            raise ValueError("Aucun aliment ne dépasse 900 kcal pour 100 g.")
        return self


class AlimentOut(AlimentIn):
    model_config = ConfigDict(from_attributes=True)

    id: str = Field(description="Identifiant lisible, fait à partir du nom ; ne change jamais.", examples=["blanc-poulet"])
    auteur: AuteurOut | None = Field(
        default=None, description="La diététicienne qui a ajouté l'aliment ; `null` pour les aliments de base."
    )


class AlimentModifie(BaseModel):
    """Answer of PUT: the food, and how many meals were recalculated with its new values."""

    aliment: AlimentOut
    plats_recalcules: int = Field(description="Nombre de plats dont les valeurs ont été recalculées.")
