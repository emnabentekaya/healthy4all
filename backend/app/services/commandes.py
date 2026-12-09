"""Rules for orders, checked on the server even though Angular's PlanSemaineService checks them too
(a request can be sent without the Angular app): at least one meal; every meal exists, is served
in that slot, suits the diet and has none of the excluded allergens; the total stays within the
budget. Only a `validee` order can be changed or cancelled; only an `annulee` one can be deleted.
A patient followed by a dietitian doesn't order: the dietitian composes their weeks (services/patients.py),
and the patient can't change or cancel those weeks."""

from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

from sqlmodel import Session, select

from app.models import Commande, LigneCommande, Plat, Role, StatutCommande, Utilisateur
from app.schemas.commande import CommandeIn
from app.services.erreurs import Conflit, Interdit, Introuvable, Invalide

JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"]


def prochain_lundi(aujourdhui: date | None = None) -> date:
    """Monday of next week (a week later if today is Monday), like prochainLundi() in Angular."""
    aujourdhui = aujourdhui or date.today()
    return aujourdhui + timedelta(days=(7 - aujourdhui.weekday()) or 7)


def lister(session: Session, utilisateur: Utilisateur, statut: str | None = None) -> list[Commande]:
    """A client sees their own orders, an admin everyone's; most recent first."""
    requete = select(Commande).order_by(Commande.cree_le.desc(), Commande.id.desc())  # type: ignore[attr-defined]
    if utilisateur.role != Role.ADMIN:
        requete = requete.where(Commande.utilisateur_id == utilisateur.id)
    if statut:
        requete = requete.where(Commande.statut == statut)
    return list(session.exec(requete))


def obtenir(session: Session, utilisateur: Utilisateur, commande_id: int) -> Commande:
    commande = session.get(Commande, commande_id)
    # Someone else's order answers 404 like a missing one: no hint that it exists.
    if commande is None or (utilisateur.role != Role.ADMIN and commande.utilisateur_id != utilisateur.id):
        raise Introuvable("Commande introuvable.")
    return commande


def creer(session: Session, utilisateur: Utilisateur, donnees: CommandeIn) -> Commande:
    _exiger_sans_suivi(utilisateur)
    lignes, total = _verifier(session, donnees, deja_commandes={})
    commande = Commande(
        utilisateur_id=utilisateur.id,
        regimes=[donnees.regime_id],
        budget=_decimal(donnees.budget),
        allergenes_exclus=list(donnees.allergenes_exclus),
        semaine_du=prochain_lundi(),
        total=total,
        lignes=lignes,
    )
    session.add(commande)
    session.commit()
    session.refresh(commande)
    return commande


def modifier(session: Session, utilisateur: Utilisateur, commande_id: int, donnees: CommandeIn) -> Commande:
    """Replaces the week's content, with the same rules. A meal already in the order keeps the
    price it was ordered at: a price rise after ordering doesn't change what the client pays."""
    _exiger_sans_suivi(utilisateur)
    commande = obtenir(session, utilisateur, commande_id)
    _exiger_composee_par_le_client(commande, utilisateur)
    _exiger(commande, StatutCommande.VALIDEE, "modifiée")
    deja_commandes = {l.plat_id: l.prix_unitaire for l in commande.lignes if l.plat_id is not None}
    lignes, total = _verifier(session, donnees, deja_commandes)
    commande.regimes = [donnees.regime_id]
    commande.budget = _decimal(donnees.budget)
    commande.allergenes_exclus = list(donnees.allergenes_exclus)
    commande.lignes = lignes  # old lines are deleted (delete-orphan)
    commande.total = total
    commande.modifie_le = datetime.now(timezone.utc)
    return _enregistrer(session, commande)


def annuler(session: Session, utilisateur: Utilisateur, commande_id: int) -> Commande:
    commande = obtenir(session, utilisateur, commande_id)
    _exiger_composee_par_le_client(commande, utilisateur)
    _exiger(commande, StatutCommande.VALIDEE, "annulée")
    return _changer_statut(session, commande, StatutCommande.ANNULEE)


def livrer(session: Session, admin: Utilisateur, commande_id: int) -> Commande:
    commande = obtenir(session, admin, commande_id)
    _exiger(commande, StatutCommande.VALIDEE, "livrée")
    return _changer_statut(session, commande, StatutCommande.LIVREE)


def supprimer(session: Session, utilisateur: Utilisateur, commande_id: int) -> None:
    """A placed or delivered order stays on record; only a cancelled one can be deleted."""
    commande = obtenir(session, utilisateur, commande_id)
    _exiger(commande, StatutCommande.ANNULEE, "supprimée (annulez-la d'abord)")
    session.delete(commande)
    session.commit()


def plat_a_livrer(session: Session, plat_id: int) -> bool:
    """True if the meal is in an order still to deliver (used before deleting a meal)."""
    requete = (
        select(LigneCommande.id)
        .join(Commande)
        .where(LigneCommande.plat_id == plat_id, Commande.statut == StatutCommande.VALIDEE)
    )
    return session.exec(requete).first() is not None


def _exiger_sans_suivi(utilisateur: Utilisateur) -> None:
    if utilisateur.nutritionniste_id is not None:
        raise Interdit("Votre diététicienne compose vos semaines : vous ne pouvez pas commander vous-même.")


def _exiger_composee_par_le_client(commande: Commande, utilisateur: Utilisateur) -> None:
    """A dietitian's week is changed by the dietitian only (an admin still can, e.g. to deliver it)."""
    if commande.nutritionniste_id is not None and utilisateur.role != Role.ADMIN:
        raise Interdit("Cette semaine a été composée par votre diététicienne : elle seule peut la modifier.")


def verifier_plat(
    plat: Plat, creneau: str, regimes: list[str], exclus: set[str], ou: str, erreurs: list[str]
) -> None:
    """Rules every meal of a week must meet, for a client's order and a dietitian's week alike:
    served in that slot, suits every diet, none of the excluded allergens. Problems go in `erreurs`."""
    if creneau not in plat.creneaux:
        erreurs.append(f"{ou} : « {plat.nom} » n'est pas servi à ce repas.")
    for regime in regimes:
        if regime not in plat.regimes:
            erreurs.append(f"{ou} : « {plat.nom} » n'est pas adapté au régime {regime}.")
    communs = exclus.intersection(plat.allergenes)
    if communs:
        erreurs.append(f"{ou} : « {plat.nom} » contient {', '.join(sorted(communs))}.")


def _exiger(commande: Commande, statut: StatutCommande, action: str) -> None:
    if commande.statut != statut:
        raise Conflit(f"Cette commande est « {commande.statut} » : elle ne peut pas être {action}.")


def _changer_statut(session: Session, commande: Commande, statut: StatutCommande) -> Commande:
    commande.statut = statut
    commande.modifie_le = datetime.now(timezone.utc)
    return _enregistrer(session, commande)


def _enregistrer(session: Session, commande: Commande) -> Commande:
    session.add(commande)
    session.commit()
    session.refresh(commande)
    return commande


def _decimal(valeur: float) -> Decimal:
    # Through str: Decimal(12.1) would keep the float's binary error (12.0999999…).
    return Decimal(str(valeur))


def _verifier(
    session: Session, donnees: CommandeIn, deja_commandes: dict[int, Decimal]
) -> tuple[list[LigneCommande], Decimal]:
    """Checks every rule and lists every problem at once, not only the first one, so the client
    can fix them all. Returns the lines to save (with their price) and the total."""
    erreurs: list[str] = []
    if not donnees.lignes:
        erreurs.append("La semaine doit contenir au moins un plat.")

    # The same meal twice in the same slot of the same day becomes one line with quantity 2.
    quantites: dict[tuple[int, str, int], int] = {}
    for ligne in donnees.lignes:
        cle = (ligne.jour, ligne.creneau, ligne.plat_id)
        quantites[cle] = quantites.get(cle, 0) + ligne.quantite

    exclus = set(donnees.allergenes_exclus)
    lignes: list[LigneCommande] = []
    total = Decimal("0")
    for (jour, creneau, plat_id), quantite in quantites.items():
        ou = f"{JOURS[jour]}, {creneau}"
        plat = session.get(Plat, plat_id)
        if plat is None:
            erreurs.append(f"{ou} : le plat n°{plat_id} n'existe pas.")
            continue
        verifier_plat(plat, creneau, [donnees.regime_id], exclus, ou, erreurs)
        prix = deja_commandes.get(plat_id, plat.prix)
        total += prix * quantite
        lignes.append(LigneCommande(
            jour=jour, creneau=creneau, plat_id=plat_id, nom_plat=plat.nom, prix_unitaire=prix, quantite=quantite,
        ))

    budget = _decimal(donnees.budget)
    if total > budget:
        erreurs.append(f"Le total ({total:.3f} DT) dépasse le budget ({budget:.3f} DT).")
    if erreurs:
        raise Invalide("La commande ne respecte pas les règles.", erreurs)
    return lignes, total
