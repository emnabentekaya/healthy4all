"""Entry point of the API: creates the FastAPI application, CORS, and mounts the routers under /api.

Run locally from backend/ (Smart App Control blocks the .exe launchers, so go through python -m):
    python -m fastapi dev app/main.py --port 5000
"""

from fastapi import APIRouter, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import parametres
from app.routers import aliments, auth, commandes, nutritionnistes, patients, plats, sante
from app.services.erreurs import ErreurMetier

# Groups shown in Swagger UI, with a description each. A tag is added here with each new router.
TAGS = [
    {"name": "Authentification", "description": "Inscription d'un patient ou d'une diététicienne, connexion (jeton JWT), compte connecté, demande de suivi. "
     "Pour tester les routes protégées : **Authorize**, puis l'e-mail et le mot de passe d'un compte."},
    {"name": "Commandes", "description": "Les semaines commandées par les clients, vérifiées par le serveur (régime, allergènes, budget). "
     "Un patient suivi par une diététicienne ne commande pas lui-même : il voit ici les semaines qu'elle a composées."},
    {"name": "Patients", "description": "Espace diététicienne : demandes de suivi, prise en charge, dossiers, et semaines composées "
     "pour chaque patient (chaque semaine enregistrée est une commande)."},
    {"name": "Diététiciennes", "description": "Administration : valider ou refuser les comptes de diététiciennes."},
    {"name": "Plats", "description": "Le catalogue des repas. Les valeurs nutritionnelles sont calculées à partir des ingrédients."},
    {"name": "Aliments", "description": "Les aliments dont les plats sont faits, avec leurs valeurs pour 100 g."},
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
            "Comptes (patients, diététiciennes), plats, aliments, commandes et suivi des patients par une diététicienne."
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
        allow_methods=["GET", "POST", "PUT", "DELETE"],  # no PATCH route
        allow_headers=["Authorization", "Content-Type"],
    )

    # Services raise business errors (403 forbidden, 404 not found, 409 conflict, 422 rule broken)
    # without knowing about HTTP; this turns each one into an answer
    # {"detail": "message en français"}, plus "erreurs": [every broken rule] when there are several.
    @application.exception_handler(ErreurMetier)
    def erreur_metier(_: Request, erreur: ErreurMetier) -> JSONResponse:
        contenu = {"detail": erreur.message}
        if erreur.erreurs:
            contenu["erreurs"] = erreur.erreurs
        return JSONResponse(status_code=erreur.statut, content=contenu)

    # Every route lives under /api, so Nginx can send /api/… to this container and the rest to Angular.
    api = APIRouter(prefix="/api")
    api.include_router(auth.router)
    api.include_router(plats.router)
    api.include_router(commandes.router)
    api.include_router(patients.router)
    api.include_router(nutritionnistes.router)
    api.include_router(aliments.router)
    api.include_router(sante.router)
    application.include_router(api)
    return application


app = creer_application()
