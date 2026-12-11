"""Accounts: sign-up (patients and dietitians), login, follow-up requests, dietitian validation."""

from datetime import datetime, timezone

from sqlmodel import Session, select

from app.models import Commande, Role, StatutCommande, StatutCompte, Utilisateur
from app.schemas.auth import CompteModifIn, InscriptionIn, InscriptionNutritionnisteIn, UtilisateurOut
from app.security import hacher_mot_de_passe, verifier_mot_de_passe
from app.services.erreurs import Conflit, Interdit, Introuvable, Invalide


def inscrire(session: Session, donnees: InscriptionIn, role: Role = Role.CLIENT) -> Utilisateur:
    """The public sign-up route always creates an active client (patient); admins only come from seed.py."""
    return _creer(session, donnees.model_dump(), role=role, statut=StatutCompte.ACTIF)


def inscrire_nutritionniste(session: Session, donnees: InscriptionNutritionnisteIn) -> Utilisateur:
    """A dietitian can't log in until an administrator has checked their professional number."""
    return _creer(session, donnees.model_dump(), role=Role.NUTRITIONNISTE, statut=StatutCompte.EN_ATTENTE)


def authentifier(session: Session, email: str, mot_de_passe: str) -> Utilisateur | None:
    """The account if the e-mail and password match, otherwise None. The caller says only
    "e-mail ou mot de passe incorrect", never which one, so nobody can test which e-mails exist.
    Whether the account may log in (dietitian validated) is checked by the caller afterwards."""
    utilisateur = session.exec(select(Utilisateur).where(Utilisateur.email == email.lower())).first()
    if utilisateur is None or not verifier_mot_de_passe(mot_de_passe, utilisateur.mot_de_passe_hash):
        return None
    return utilisateur


def vers_out(session: Session, utilisateur: Utilisateur) -> UtilisateurOut:
    """The account as the API shows it, with the name of the patient's dietitian if any."""
    out = UtilisateurOut.model_validate(utilisateur)
    if utilisateur.nutritionniste_id is not None:
        nutritionniste = session.get(Utilisateur, utilisateur.nutritionniste_id)
        if nutritionniste is not None:
            out.nutritionniste_nom = f"{nutritionniste.prenom} {nutritionniste.nom}"
    return out


def modifier_compte(session: Session, utilisateur: Utilisateur, donnees: CompteModifIn) -> Utilisateur:
    """Name, e-mail, phone, address and (optionally) password of one's own account. Role, status and
    professional number stay as they are: the number was checked by an administrator."""
    if not verifier_mot_de_passe(donnees.mot_de_passe_actuel, utilisateur.mot_de_passe_hash):
        raise Interdit("Mot de passe actuel incorrect.")
    email = donnees.email.lower()
    autre = session.exec(select(Utilisateur).where(Utilisateur.email == email, Utilisateur.id != utilisateur.id)).first()
    if autre is not None:
        raise Conflit("Un compte existe déjà avec cet e-mail.")
    telephone = (donnees.telephone or "").strip() or None
    if utilisateur.role == Role.NUTRITIONNISTE and (telephone is None or len(telephone) < 6):
        raise Invalide("Le téléphone est obligatoire pour un diététicien.")
    utilisateur.prenom = donnees.prenom.strip()
    utilisateur.nom = donnees.nom.strip()
    utilisateur.email = email
    utilisateur.telephone = telephone
    utilisateur.adresse = (donnees.adresse or "").strip() or None
    if donnees.nouveau_mot_de_passe:
        utilisateur.mot_de_passe_hash = hacher_mot_de_passe(donnees.nouveau_mot_de_passe)
    return _enregistrer(session, utilisateur)


def changer_suivi(session: Session, utilisateur: Utilisateur, souhaite: bool) -> Utilisateur:
    """A patient asks for a dietitian, or withdraws. Withdrawing while followed ends the follow-up."""
    if utilisateur.role != Role.CLIENT:
        raise Interdit("Seuls les patients peuvent demander un suivi.")
    utilisateur.souhaite_suivi = souhaite
    if not souhaite and utilisateur.nutritionniste_id is not None:
        terminer_suivi(session, utilisateur)
    return _enregistrer(session, utilisateur)


def terminer_suivi(session: Session, patient: Utilisateur) -> None:
    """The patient composes their own weeks again. Weeks their dietitian had ordered and that are not
    delivered yet are cancelled: nobody would be left to change them. Commit is left to the caller."""
    patient.nutritionniste_id = None
    a_annuler = session.exec(
        select(Commande).where(
            Commande.utilisateur_id == patient.id,
            Commande.nutritionniste_id.is_not(None),  # type: ignore[union-attr]
            Commande.statut == StatutCommande.VALIDEE,
        )
    )
    for commande in a_annuler:
        commande.statut = StatutCommande.ANNULEE
        commande.modifie_le = datetime.now(timezone.utc)
        session.add(commande)
    session.add(patient)


def lister_nutritionnistes(session: Session, statut: StatutCompte | None = None) -> list[Utilisateur]:
    """For the administrator: waiting accounts first, then by name."""
    requete = select(Utilisateur).where(Utilisateur.role == Role.NUTRITIONNISTE)
    if statut:
        requete = requete.where(Utilisateur.statut == statut)
    comptes = list(session.exec(requete))
    ordre = {StatutCompte.EN_ATTENTE: 0, StatutCompte.ACTIF: 1, StatutCompte.REFUSE: 2}
    return sorted(comptes, key=lambda u: (ordre.get(u.statut, 3), u.nom.lower(), u.prenom.lower()))


def changer_statut_nutritionniste(session: Session, compte_id: int, statut: StatutCompte) -> Utilisateur:
    """Validate (actif) or refuse a dietitian. An admin can also refuse an account validated earlier:
    their patients then go back to composing their own weeks."""
    compte = session.get(Utilisateur, compte_id)
    if compte is None or compte.role != Role.NUTRITIONNISTE:
        raise Introuvable("Diététicien introuvable.")
    compte.statut = statut
    if statut == StatutCompte.REFUSE:
        for patient in session.exec(select(Utilisateur).where(Utilisateur.nutritionniste_id == compte.id)):
            terminer_suivi(session, patient)
    return _enregistrer(session, compte)


def _creer(session: Session, champs: dict, role: Role, statut: StatutCompte) -> Utilisateur:
    email = champs.pop("email").lower()
    mot_de_passe = champs.pop("mot_de_passe")
    if session.exec(select(Utilisateur).where(Utilisateur.email == email)).first():
        raise Conflit("Un compte existe déjà avec cet e-mail.")
    utilisateur = Utilisateur(
        **champs, email=email, mot_de_passe_hash=hacher_mot_de_passe(mot_de_passe), role=role, statut=statut
    )
    return _enregistrer(session, utilisateur)


def _enregistrer(session: Session, utilisateur: Utilisateur) -> Utilisateur:
    session.add(utilisateur)
    session.commit()
    session.refresh(utilisateur)
    return utilisateur
