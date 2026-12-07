"""Text helpers shared by the services: same rules as `normaliser` in Angular's aliment.service.ts."""

import re
import unicodedata


def normaliser(texte: str) -> str:
    """Lower case, no accents, œ → oe, single spaces: "  Bœuf  Haché" → "boeuf hache"."""
    sans_accents = "".join(
        c for c in unicodedata.normalize("NFD", texte) if unicodedata.category(c) != "Mn"
    )
    return re.sub(r"\s+", " ", sans_accents.lower().replace("œ", "oe").replace("æ", "ae").strip())


def slug(texte: str, defaut: str) -> str:
    """"Salade méchouia allégée" → "salade-mechouia-allegee"."""
    return re.sub(r"[^a-z0-9]+", "-", normaliser(texte)).strip("-") or defaut
