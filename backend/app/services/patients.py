"""A dietitian's patients and the weeks she composes for them.

- A patient is a client account that asked for follow-up (`souhaite_suivi`). Dietitians see the
  requests nobody has taken yet, and choose to take one in charge or not: taking in charge means
  filling in the patient's file (diets, allergens, targets), so the file always exists for a followed patient.
- A dietitian only sees and changes her own patients; someone else's answers 404, like a missing one.
- A week she saves is ordered for the patient at once (an order with `nutritionniste_id` set): one per
  patient and week, among the next 4 Mondays; every meal suits all the patient's diets, has none of
  their allergens, appears at most once per slot and day, and its adjustable portions stay between
  half and double the standard. No budget: the patient pays the catalogue price of the meals.
"""

from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

from sqlmodel import Session, select

from app.models import Commande, DossierPatient, LigneCommande, Plat, Role, StatutCommande, Utilisateur
from app.schemas.patient import DossierIn, DossierOut, PatientOut, ProgrammeIn
from app.services import utilisateurs
from app.services.commandes import JOURS, prochain_lundi, verifier_plat
from app.services.erreurs import Conflit, Introuvable, Invalide

SEMAINES_PROPOSEES = 4


# --- Patients ------------------------------------------------------------------------------

def demandes(session: Session) -> list[Utilisateur]:
    """Clients who asked for follow-up and that no dietitian has taken yet, oldest request first."""
    requete = select(Utilisateur).where(
        Utilisateur.role == Role.CLIENT,
        Utilisateur.souhaite_suivi.is_(True),  # type: ignore[attr-defined]
        Utilisateur.nutritionniste_id.is_(None),  # type: ignore[union-attr]
    ).order_by(Utilisateur.cree_le, Utilisateur.id)  # type: ignore[arg-type]
    return list(session.exec(requete))


def mes_patients(session: Session, nutritionniste: Utilisateur) -> list[Utilisateur]:
    requete = select(Utilisateur).where(Utilisateur.nutritionniste_id == nutritionniste.id)
    return sorted(session.exec(requete), key=lambda u: (u.nom.lower(), u.prenom.lower()))


def obtenir(session: Session, nutritionniste: Utilisateur, patient_id: int) -> Utilisateur:
    patient = session.get(Utilisateur, patient_id)
    if patient is None or patient.nutritionniste_id != nutritionniste.id:
        raise Introuvable("Patient introuvable.")
    return patient


def prendre_en_charge(session: Session, nutritionniste: Utilisateur, patient_id: int, dossier: DossierIn) -> Utilisateur:
    patient = session.get(Utilisateur, patient_id)
    if patient is None or patient.role != Role.CLIENT or not patient.souhaite_suivi:
        raise Introuvable("Demande de suivi introuvable.")
    if patient.nutritionniste_id is not None:
        # Two dietitians clicking at the same time: the second one is told, not silently overwritten.
        raise Conflit("Ce patient est déjà suivi par une diététicienne.")
    patient.nutritionniste_id = nutritionniste.id
    _ecrire_dossier(session, patient.id, dossier)  # type: ignore[arg-type]
    session.add(patient)
    session.commit()
    session.refresh(patient)
    return patient


def modifier_dossier(session: Session, nutritionniste: Utilisateur, patient_id: int, dossier: DossierIn) -> Utilisateur:
    patient = obtenir(session, nutritionniste, patient_id)
    _ecrire_dossier(session, patient.id, dossier)  # type: ignore[arg-type]
    session.commit()
    session.refresh(patient)
    return patient


def terminer_suivi(session: Session, nutritionniste: Utilisateur, patient_id: int) -> None:
    """The patient goes back to the requests list (they still want a dietitian) and composes their
    own weeks meanwhile. Their file is kept, for whoever takes them next."""
    patient = obtenir(session, nutritionniste, patient_id)
    utilisateurs.terminer_suivi(session, patient)
    session.commit()


def vers_out(session: Session, patient: Utilisateur) -> PatientOut:
    dossier = session.get(DossierPatient, patient.id)
    return PatientOut(
        id=patient.id,  # type: ignore[arg-type]
        email=patient.email,
        nom=patient.nom,
        prenom=patient.prenom,
        telephone=patient.telephone,
        adresse=patient.adresse,
        inscrit_le=patient.cree_le,
        # A request shows no file even if an earlier dietitian wrote one: it belongs to whoever takes them.
        dossier=DossierOut.model_validate(dossier) if dossier and patient.nutritionniste_id else None,
    )


def _ecrire_dossier(session: Session, patient_id: int, donnees: DossierIn) -> None:
    valeurs = donnees.model_dump()
    dossier = session.get(DossierPatient, patient_id)
    if dossier is None:
        dossier = DossierPatient(utilisateur_id=patient_id, **valeurs)
    else:
        for champ, valeur in valeurs.items():
            setattr(dossier, champ, valeur)
        dossier.modifie_le = datetime.now(timezone.utc)
    session.add(dossier)


# --- Weeks (orders composed by the dietitian) ---------------------------------------------

def programmes(session: Session, nutritionniste: Utilisateur, patient_id: int) -> list[Commande]:
    """Every order of the patient (theirs and the dietitian's), most recent week first: the dietitian
    sees what the patient ate before she took them in charge too."""
    patient = obtenir(session, nutritionniste, patient_id)
    requete = select(Commande).where(Commande.utilisateur_id == patient.id)
    return sorted(session.exec(requete), key=lambda c: (c.semaine_du, c.id), reverse=True)


def programme(session: Session, nutritionniste: Utilisateur, patient_id: int, commande_id: int) -> Commande:
    patient = obtenir(session, nutritionniste, patient_id)
    commande = session.get(Commande, commande_id)
    if commande is None or commande.utilisateur_id != patient.id:
        raise Introuvable("Programme introuvable.")
    return commande


def creer_programme(session: Session, nutritionniste: Utilisateur, patient_id: int, donnees: ProgrammeIn) -> Commande:
    patient = obtenir(session, nutritionniste, patient_id)
    dossier = _dossier(session, patient)
    lignes, total = _verifier(session, patient, dossier, donnees, sauf_id=None)
    commande = Commande(
        utilisateur_id=patient.id,  # type: ignore[arg-type]
        nutritionniste_id=nutritionniste.id,
        regimes=list(dossier.regimes),
        budget=None,
        allergenes_exclus=list(dossier.allergenes),
        semaine_du=donnees.semaine_du,
        total=total,
        lignes=lignes,
    )
    return _enregistrer(session, commande)


def modifier_programme(
    session: Session, nutritionniste: Utilisateur, patient_id: int, commande_id: int, donnees: ProgrammeIn
) -> Commande:
    commande = _programme_modifiable(session, nutritionniste, patient_id, commande_id)
    patient = session.get(Utilisateur, patient_id)
    dossier = _dossier(session, patient)  # type: ignore[arg-type]
    lignes, total = _verifier(session, patient, dossier, donnees, sauf_id=commande.id)  # type: ignore[arg-type]
    commande.semaine_du = donnees.semaine_du
    commande.regimes = list(dossier.regimes)
    commande.allergenes_exclus = list(dossier.allergenes)
    commande.lignes = lignes  # old lines are deleted (delete-orphan)
    commande.total = total
    commande.modifie_le = datetime.now(timezone.utc)
    return _enregistrer(session, commande)


def supprimer_programme(session: Session, nutritionniste: Utilisateur, patient_id: int, commande_id: int) -> None:
    """A week not delivered yet can be removed by the dietitian (it simply isn't delivered)."""
    commande = _programme_modifiable(session, nutritionniste, patient_id, commande_id, statuts=("validee", "annulee"))
    session.delete(commande)
    session.commit()


def semaines_proposees(aujourdhui: date | None = None) -> list[date]:
    premier = prochain_lundi(aujourdhui)
    return [premier + timedelta(weeks=i) for i in range(SEMAINES_PROPOSEES)]


def _programme_modifiable(
    session: Session, nutritionniste: Utilisateur, patient_id: int, commande_id: int,
    statuts: tuple[str, ...] = ("validee",),
) -> Commande:
    commande = programme(session, nutritionniste, patient_id, commande_id)
    if commande.nutritionniste_id is None:
        raise Conflit("Cette semaine a été commandée par le patient lui-même : vous ne pouvez pas la modifier.")
    if commande.statut not in statuts:
        raise Conflit(f"Cette semaine est « {commande.statut} » : elle ne peut plus être modifiée.")
    return commande


def _dossier(session: Session, patient: Utilisateur) -> DossierPatient:
    dossier = session.get(DossierPatient, patient.id)
    if dossier is None:  # can't happen through the API: taking in charge writes the file
        raise Conflit("Remplissez d'abord le dossier du patient.")
    return dossier


def _verifier(
    session: Session, patient: Utilisateur, dossier: DossierPatient, donnees: ProgrammeIn, sauf_id: int | None
) -> tuple[list[LigneCommande], Decimal]:
    """Every rule, every problem listed at once (like an order). Returns the lines and the total."""
    erreurs: list[str] = []
    if donnees.semaine_du not in semaines_proposees():
        erreurs.append("La semaine doit être l'un des 4 prochains lundis.")
    autre = session.exec(
        select(Commande.id).where(
            Commande.utilisateur_id == patient.id,
            Commande.semaine_du == donnees.semaine_du,
            Commande.statut != StatutCommande.ANNULEE,
            Commande.id != sauf_id,
        )
    ).first()
    if autre is not None:
        erreurs.append("Ce patient a déjà une semaine commandée pour ce lundi.")
    if not donnees.lignes:
        erreurs.append("La semaine doit contenir au moins un plat.")

    exclus = set(dossier.allergenes)
    vus: set[tuple[int, str, int]] = set()
    lignes: list[LigneCommande] = []
    total = Decimal("0")
    for ligne in donnees.lignes:
        ou = f"{JOURS[ligne.jour]}, {ligne.creneau}"
        cle = (ligne.jour, ligne.creneau, ligne.plat_id)
        if cle in vus:
            erreurs.append(f"{ou} : le même plat ne peut figurer qu'une fois (agrandissez plutôt la portion).")
            continue
        vus.add(cle)
        plat = session.get(Plat, ligne.plat_id)
        if plat is None:
            erreurs.append(f"{ou} : le plat n°{ligne.plat_id} n'existe pas.")
            continue
        verifier_plat(plat, ligne.creneau, list(dossier.regimes), exclus, ou, erreurs)
        proteine = _portion(plat, "proteine", ligne.proteine, ou, erreurs)
        glucide = _portion(plat, "glucide", ligne.glucide, ou, erreurs)
        total += plat.prix
        lignes.append(LigneCommande(
            jour=ligne.jour, creneau=ligne.creneau, plat_id=plat.id, nom_plat=plat.nom,
            prix_unitaire=plat.prix, quantite=1, proteine=proteine, glucide=glucide,
        ))
    if erreurs:
        raise Invalide("Le programme ne respecte pas les règles.", erreurs)
    return lignes, total


def _portion(plat: Plat, role: str, grammes: float | None, ou: str, erreurs: list[str]) -> float | None:
    """Grams of the meal's main protein or carb for this patient. Same limits as PortionService in
    Angular: half to double the standard amount. A meal without that ingredient takes no amount."""
    ingredient = next((i for i in plat.ingredients if i.role == role), None)
    nom = "la protéine" if role == "proteine" else "le féculent"
    if ingredient is None:
        if grammes is not None:
            erreurs.append(f"{ou} : « {plat.nom} » n'a pas de portion de {nom.split()[-1]} ajustable.")
        return None
    if grammes is None:
        return ingredient.grammes
    if not ingredient.grammes / 2 <= grammes <= ingredient.grammes * 2:
        erreurs.append(
            f"{ou} : {nom} de « {plat.nom} » doit rester entre {ingredient.grammes / 2:g} et "
            f"{ingredient.grammes * 2:g} g (standard {ingredient.grammes:g} g)."
        )
    return grammes


def _enregistrer(session: Session, commande: Commande) -> Commande:
    session.add(commande)
    session.commit()
    session.refresh(commande)
    return commande
