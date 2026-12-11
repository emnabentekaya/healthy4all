"""/api/commandes: a client's weeks. Thin router: validate, call the service, answer.
Every route needs a logged-in user; a client only ever reaches their own orders."""

from fastapi import APIRouter, Path, Query, status

from app.database import SessionDep
from app.schemas.commande import CommandeIn, CommandeOut, Statut
from app.schemas.commun import ErreurOut
from app.security import AdminCourant, UtilisateurCourant
from app.services import commandes as service

router = APIRouter(prefix="/commandes", tags=["Commandes"])

ID = Path(description="Identifiant de la commande.", examples=[1])
NON_CONNECTE = {401: {"model": ErreurOut, "description": "Jeton absent, invalide ou expiré."}}
INTROUVABLE = {404: {"model": ErreurOut, "description": "Commande introuvable (ou d'un autre client)."}}
REGLES = {422: {"model": ErreurOut, "description": "Données invalides, ou règles non respectées : la liste `erreurs` donne chaque problème (budget, régime, allergène, créneau, plat inconnu)."}}


# A patient followed by a dietitian doesn't order, and can't change the weeks she composed.
SUIVI = {403: {"model": ErreurOut, "description": "Patient suivi par un diététicien : c'est le diététicien qui compose et modifie ses semaines."}}


def conflit(description: str) -> dict:
    return {409: {"model": ErreurOut, "description": description}}


@router.get("", summary="Lister mes commandes", response_model=list[CommandeOut], responses=NON_CONNECTE)
def lister(
    session: SessionDep,
    utilisateur: UtilisateurCourant,
    statut: Statut | None = Query(default=None, description="Ne garder que les commandes de ce statut."),
) -> list[CommandeOut]:
    """Les commandes du client connecté, la plus récente d'abord. Un administrateur voit celles de tous les clients."""
    return [CommandeOut.model_validate(c) for c in service.lister(session, utilisateur, statut)]


@router.get("/{commande_id}", summary="Détail d'une commande", response_model=CommandeOut,
            responses={**NON_CONNECTE, **INTROUVABLE})
def obtenir(session: SessionDep, utilisateur: UtilisateurCourant, commande_id: int = ID) -> CommandeOut:
    """Une commande du client connecté (de n'importe quel client pour un administrateur)."""
    return CommandeOut.model_validate(service.obtenir(session, utilisateur, commande_id))


@router.post("", summary="Commander une semaine", response_model=CommandeOut, status_code=status.HTTP_201_CREATED,
             responses={**NON_CONNECTE, **SUIVI, **REGLES})
def creer(session: SessionDep, utilisateur: UtilisateurCourant, donnees: CommandeIn) -> CommandeOut:
    """Crée la commande de la semaine prochaine (du lundi au dimanche), au statut `validee`.
    Le serveur prend le prix de chaque plat dans le catalogue, calcule le total et vérifie toutes les règles :
    au moins un plat ; chaque plat existe, est servi à ce repas, convient au régime et ne contient aucun allergène
    exclu ; le total ne dépasse pas le budget."""
    return CommandeOut.model_validate(service.creer(session, utilisateur, donnees))


@router.put("/{commande_id}", summary="Modifier une commande", response_model=CommandeOut,
            responses={**NON_CONNECTE, **SUIVI, **INTROUVABLE, **conflit("La commande est livrée ou annulée."), **REGLES})
def modifier(session: SessionDep, utilisateur: UtilisateurCourant, donnees: CommandeIn, commande_id: int = ID) -> CommandeOut:
    """Remplace le contenu d'une commande encore `validee`, avec les mêmes règles qu'à la création.
    Un plat déjà présent garde le prix auquel il avait été commandé."""
    return CommandeOut.model_validate(service.modifier(session, utilisateur, commande_id, donnees))


@router.post("/{commande_id}/annulation", summary="Annuler une commande", response_model=CommandeOut,
             responses={**NON_CONNECTE, **SUIVI, **INTROUVABLE, **conflit("Seule une commande `validee` peut être annulée.")})
def annuler(session: SessionDep, utilisateur: UtilisateurCourant, commande_id: int = ID) -> CommandeOut:
    """Passe la commande au statut `annulee`. Elle reste visible et peut ensuite être supprimée."""
    return CommandeOut.model_validate(service.annuler(session, utilisateur, commande_id))


@router.post("/{commande_id}/livraison", summary="Marquer une commande livrée", response_model=CommandeOut,
             responses={**NON_CONNECTE, 403: {"model": ErreurOut, "description": "Réservé aux administrateurs."},
                        **INTROUVABLE, **conflit("Seule une commande `validee` peut être livrée.")})
def livrer(session: SessionDep, admin: AdminCourant, commande_id: int = ID) -> CommandeOut:
    """Passe la commande au statut `livree` : elle n'est alors plus modifiable. **Administrateurs uniquement.**"""
    return CommandeOut.model_validate(service.livrer(session, admin, commande_id))


@router.delete("/{commande_id}", summary="Supprimer une commande annulée", status_code=status.HTTP_204_NO_CONTENT,
               responses={**NON_CONNECTE, **INTROUVABLE, **conflit("Seule une commande annulée peut être supprimée.")})
def supprimer(session: SessionDep, utilisateur: UtilisateurCourant, commande_id: int = ID) -> None:
    """Supprime définitivement une commande `annulee` et ses lignes."""
    service.supprimer(session, utilisateur, commande_id)
