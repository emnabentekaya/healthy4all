"""A meal's nutrition, calculated from its ingredients: grams / 100 × the food's values per 100 g.

Same calculation and rounding as `AlimentService.calculer` in Angular, so a meal shows the same
numbers whether the browser previews it or the API saves it (a test checks this on all 51 meals).
"""

import math
from collections.abc import Iterable, Mapping
from typing import Any

MACROS = ("calories", "proteines", "glucides", "sucres", "fibres", "lipides", "graisses_saturees")
MICROS = ("sodium", "potassium", "calcium", "fer", "magnesium", "folates", "vitamine_c", "vitamine_d")
# Grams, iron and vitamin D keep one decimal; kcal and the other micros are whole numbers.
UNE_DECIMALE = {"proteines", "glucides", "sucres", "fibres", "lipides", "graisses_saturees", "fer", "vitamine_d"}


def arrondir(cle: str, valeur: float) -> float:
    """Rounds half up like JavaScript's Math.round (Python's round() rounds 0.5 to the even number)."""
    if cle in UNE_DECIMALE:
        return math.floor(valeur * 10 + 0.5) / 10
    return math.floor(valeur + 0.5)


def calculer(lignes: Iterable[tuple[float, Mapping[str, Any]]]) -> dict[str, dict[str, float]]:
    """`lignes`: (grams, the food's pour100g) for each ingredient. Rounded once, at the end:
    rounding each line would add up the errors."""
    macros = dict.fromkeys(MACROS, 0.0)
    micros = dict.fromkeys(MICROS, 0.0)
    for grammes, pour100g in lignes:
        for cle in MACROS:
            macros[cle] += grammes * pour100g["macros"][cle] / 100
        for cle in MICROS:
            micros[cle] += grammes * pour100g["micros"][cle] / 100
    return {
        "macros": {cle: arrondir(cle, v) for cle, v in macros.items()},
        "micros": {cle: arrondir(cle, v) for cle, v in micros.items()},
    }
