"""Response of the health check endpoint."""

from typing import Literal

from pydantic import BaseModel, Field


class SanteOut(BaseModel):
    statut: Literal["ok"] = Field(description="Toujours « ok » quand l'API répond.")
    version: str = Field(description="Version de l'API.", examples=["0.1.0"])
