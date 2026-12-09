"""Business errors. Services raise them with a French message; main.py turns each one into an
HTTP answer with its status code. That keeps services free of HTTP code, as CLAUDE.md requires."""


class ErreurMetier(Exception):
    """Base class: `statut` is the HTTP code main.py will answer with."""

    statut = 400

    def __init__(self, message: str, erreurs: list[str] | None = None) -> None:
        super().__init__(message)
        self.message = message
        # Every broken rule, when there are several (an order can break the budget and a diet at once).
        self.erreurs = erreurs or []


class Introuvable(ErreurMetier):
    statut = 404


class Interdit(ErreurMetier):
    """The user is logged in but their role doesn't allow it."""

    statut = 403


class Conflit(ErreurMetier):
    """The request is valid but clashes with existing data (name taken, food still used…)."""

    statut = 409


class Invalide(ErreurMetier):
    """The data breaks a business rule (unknown food, too much saturated fat…)."""

    statut = 422
