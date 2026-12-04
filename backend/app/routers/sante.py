"""Health check: lets Docker Compose and the Angular app know that the API is up."""

from fastapi import APIRouter

from app.config import parametres
from app.schemas.sante import SanteOut

router = APIRouter(prefix="/sante", tags=["Santé"])


@router.get(
    "",
    summary="Vérifier que l'API répond",
    response_model=SanteOut,
    status_code=200,
    responses={200: {"description": "L'API fonctionne."}},
)
def sante() -> SanteOut:
    """Renvoie « ok » et la version de l'API. Ne touche pas à la base de données."""
    return SanteOut(statut="ok", version=parametres().version)
