"""Settings of the API, read from environment variables.

Nothing secret is written in the code: values come from the environment (set by Docker Compose)
or, when running locally, from a `.env` file that git ignores. `.env.example` at the repo root
lists every variable with a harmless default.
"""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Parametres(BaseSettings):
    """Every setting has a type: pydantic checks and converts the environment's text values."""

    model_config = SettingsConfigDict(
        # Root .env first (shared with Docker Compose), then backend/.env if any: the last one wins.
        env_file=("../.env", ".env"),
        env_file_encoding="utf-8",
        extra="ignore",  # the root .env also holds variables for other services
    )

    titre: str = "Healthy for All API"
    version: str = "0.1.0"
    # Origins allowed to call the API from a browser (CORS), as a JSON list in the environment:
    # CORS_ORIGINES=["http://localhost:4200"]
    cors_origines: list[str] = ["http://localhost:4200"]
    # Connection to the database, e.g. postgresql+psycopg://healthy:…@localhost:5432/healthy_for_all.
    # No default on purpose: it holds a password, so it must come from the environment or .env.
    database_url: str

    # Signs the login tokens (JWT). No default either: a known secret would let anyone forge a token.
    jwt_secret: str
    jwt_algorithme: str = "HS256"
    jwt_duree_minutes: int = 120

    # Demo accounts created by seed.py; an account is skipped when its e-mail or password is missing.
    admin_email: str | None = None
    admin_mot_de_passe: str | None = None
    client_email: str | None = None
    client_mot_de_passe: str | None = None
    # A validated dietitian, and a patient who asked to be followed (shown in her requests).
    nutritionniste_email: str | None = None
    nutritionniste_mot_de_passe: str | None = None
    patient_email: str | None = None
    patient_mot_de_passe: str | None = None


@lru_cache
def parametres() -> Parametres:
    """Read once, then reused: also lets tests replace the settings with app.dependency_overrides."""
    return Parametres()
