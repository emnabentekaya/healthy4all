"""Connection to the database: one engine for the whole app, one session per request."""

from collections.abc import Iterator
from functools import lru_cache
from typing import Annotated

from fastapi import Depends
from sqlalchemy import Engine, event
from sqlmodel import Session, create_engine

from app.config import parametres


@lru_cache
def moteur() -> Engine:
    """Created on first use (not at import), so tests can point DATABASE_URL elsewhere first."""
    url = parametres().database_url
    if url.startswith("sqlite"):
        # SQLite (tests only): allow use from FastAPI's threads, and turn on foreign keys,
        # which SQLite ignores by default. PostgreSQL needs neither.
        engine = create_engine(url, connect_args={"check_same_thread": False})
        event.listen(engine, "connect", lambda connexion, _: connexion.execute("PRAGMA foreign_keys=ON"))
        return engine
    return create_engine(url, pool_pre_ping=True)


def obtenir_session() -> Iterator[Session]:
    """FastAPI dependency: a session opened for the request and closed after the response."""
    with Session(moteur()) as session:
        yield session


# Shorthand for routers: `session: SessionDep` instead of `session: Session = Depends(obtenir_session)`.
SessionDep = Annotated[Session, Depends(obtenir_session)]
