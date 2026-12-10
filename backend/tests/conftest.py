"""Shared test setup: a fresh, empty database for each test.

By default an in-memory SQLite database: fast, nothing to install. To run the same tests on
PostgreSQL (some errors only exist there, e.g. comparing json columns), set TEST_DATABASE_URL:
each test then works in a separate schema `tests`, dropped and recreated, so the real tables of
the database are never touched:
    $env:TEST_DATABASE_URL = "postgresql+psycopg://healthy:changez-moi@localhost:5432/healthy_for_all"
    python -m pytest

The app reads DATABASE_URL at start-up, so it is set before the app is imported. Each test then
gets its own engine, and the API's session dependency is replaced to use it.
"""

import os

os.environ.setdefault("DATABASE_URL", "sqlite://")
# Tokens are signed with this test secret, never the one of .env.
os.environ["JWT_SECRET"] = "secret-de-test-assez-long-pour-hs256-0123456789"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import event, text  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402
from sqlmodel import Session, SQLModel, create_engine  # noqa: E402

import app.models  # noqa: E402,F401  (registers the tables)
from app.database import obtenir_session  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Role  # noqa: E402
from app.schemas.auth import InscriptionIn  # noqa: E402
from app.services import utilisateurs  # noqa: E402
from seed import charger  # noqa: E402


URL_POSTGRES = os.environ.get("TEST_DATABASE_URL")


def moteur_de_test():
    if URL_POSTGRES:
        # Every connection looks in the `tests` schema first, so the tables are created there.
        moteur = create_engine(URL_POSTGRES, connect_args={"options": "-c search_path=tests"})
        with moteur.begin() as connexion:
            connexion.execute(text("DROP SCHEMA IF EXISTS tests CASCADE"))
            connexion.execute(text("CREATE SCHEMA tests"))
        return moteur
    # StaticPool: one connection shared by everyone, otherwise each one gets its own empty
    # in-memory database. Foreign keys turned on, as PostgreSQL always does.
    moteur = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    event.listen(moteur, "connect", lambda connexion, _: connexion.execute("PRAGMA foreign_keys=ON"))
    return moteur


@pytest.fixture
def session():
    moteur = moteur_de_test()
    SQLModel.metadata.create_all(moteur)
    with Session(moteur) as s:
        yield s
    moteur.dispose()


@pytest.fixture
def client(session):
    app.dependency_overrides[obtenir_session] = lambda: session
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def catalogue(session):
    """The 131 foods and 51 meals of the Angular app."""
    return charger(session)


def _entete(client, session, email: str, role: Role) -> dict[str, str]:
    """Creates an account, logs in through the API and returns the Authorization header."""
    utilisateurs.inscrire(session, InscriptionIn(email=email, mot_de_passe="motdepasse1", nom="Test", prenom="T"), role)
    jeton = client.post("/api/auth/connexion", data={"username": email, "password": "motdepasse1"}).json()["access_token"]
    return {"Authorization": f"Bearer {jeton}"}


@pytest.fixture
def admin(client, session):
    return _entete(client, session, "admin@test.tn", Role.ADMIN)


@pytest.fixture
def cliente(client, session):
    return _entete(client, session, "salma@test.tn", Role.CLIENT)


@pytest.fixture
def autre_cliente(client, session):
    return _entete(client, session, "amel@test.tn", Role.CLIENT)


@pytest.fixture
def nutritionniste(client, session):
    """A dietitian already validated (created directly with the active status)."""
    return _entete(client, session, "nadia@test.tn", Role.NUTRITIONNISTE)


@pytest.fixture
def autre_nutritionniste(client, session):
    return _entete(client, session, "rim@test.tn", Role.NUTRITIONNISTE)
