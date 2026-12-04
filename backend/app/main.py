"""Entry point of the API: creates the FastAPI application, CORS, and mounts the routers under /api.

Run locally from backend/ (Smart App Control blocks the .exe launchers, so go through python -m):
    python -m fastapi dev app/main.py --port 5000
"""

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import parametres
from app.routers import sante

# Groups shown in Swagger UI, with a description each. A tag is added here with each new router.
TAGS = [
    {"name": "Santé", "description": "État de l'API."},
]


def creer_application() -> FastAPI:
    """Builds the app. A function rather than module-level code, so tests can build a fresh one."""
    p = parametres()
    application = FastAPI(
        title=p.titre,
        version=p.version,
        description=(
            "API REST de Healthy for All : repas thérapeutiques livrés chaque semaine "
            "(diabète de type 1 et 2, grossesse, post-partum, ménopause). "
            "Plats, aliments, commandes, patients et programmes."
        ),
        docs_url="/swagger",  # Swagger UI, required by the course
        redoc_url="/redoc",
        openapi_tags=TAGS,
    )

    # CORS: the browser only lets the Angular app (another origin, localhost:4200) read the
    # API's answers if the API says so. Origins come from the settings, never "*".
    application.add_middleware(
        CORSMiddleware,
        allow_origins=p.cors_origines,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "DELETE"],
        allow_headers=["Authorization", "Content-Type"],
    )

    # Every route lives under /api, so Nginx can send /api/… to this container and the rest to Angular.
    api = APIRouter(prefix="/api")
    api.include_router(sante.router)
    application.include_router(api)
    return application


app = creer_application()
