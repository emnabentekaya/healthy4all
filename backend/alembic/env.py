"""Alembic: applies the migrations of alembic/versions/ to the database of DATABASE_URL.

    python -m alembic upgrade head                              apply every migration
    python -m alembic revision --autogenerate -m "message"      write a new one after changing app/models
"""

from logging.config import fileConfig

from sqlalchemy import engine_from_config, pool
from sqlmodel import SQLModel

from alembic import context

import app.models  # noqa: F401  registers every table in SQLModel.metadata
from app.config import parametres

config = context.config
# The URL comes from the environment / .env, like the API's: one place for the password.
config.set_main_option("sqlalchemy.url", parametres().database_url.replace("%", "%%"))

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = SQLModel.metadata


def run_migrations_offline() -> None:
    """Writes the SQL instead of running it: python -m alembic upgrade head --sql"""
    context.configure(
        url=config.get_main_option("sqlalchemy.url"),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}), prefix="sqlalchemy.", poolclass=pool.NullPool
    )
    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            # SQLite can't alter tables in place: "batch" mode copies them. PostgreSQL doesn't need it.
            render_as_batch=connection.dialect.name == "sqlite",
        )
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
