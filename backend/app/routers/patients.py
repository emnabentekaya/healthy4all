"""/api/patients: a dietitian's follow-up requests, her patients, their files and the weeks she
composes for them (each saved week is an order). Validated dietitians only."""

from fastapi import APIRouter, Path, Response, status

from app.database import SessionDep
from app.schemas.commande import CommandeOut
from app.schemas.commun import ErreurOut
from app.schemas.patient import DossierIn, PatientOut, ProgrammeIn
from app.security import NutritionnisteCourant
from app.services import patients as service

router = APIRouter(prefix="/patients", tags=["Patients"])

ERREURS_ROLE = {
    401: {"model": ErreurOut, "description": "Jeton absent, invalide ou expiré."},
    403: {"model": ErreurOut, "description": "Action réservée aux diététiciennes validées."},
}
INTROUVABLE = {404: {"model": ErreurOut, "description": "Patient introuvable (ou suivi par une autre diététicienne)."}}
PATIENT_ID = Path(description="Identifiant du compte du patient.", examples=[2])
PROGRAMME_ID = Path(description="Identifiant de la semaine (c'est une commande).", examples=[1])


@router.get("/demandes", summary="Demandes de suivi", response_model=list[PatientOut], responses=ERREURS_ROLE)
def demandes(session: SessionDep, _moi: NutritionnisteCourant) -> list[PatientOut]:
    """Les patients qui ont demandé un suivi et qu'aucune diététicienne n'a encore pris en charge
    (les plus anciennes demandes d'abord). Les patients qui veulent seulement les repas n'y figurent pas."""
    return [service.vers_out(session, p) for p in service.demandes(session)]


@router.get("", summary="Mes patients", response_model=list[PatientOut], responses=ERREURS_ROLE)
def mes_patients(session: SessionDep, moi: NutritionnisteCourant) -> list[PatientOut]:
    """Les patients que la diététicienne connectée suit, avec leur dossier, par nom."""
    return [service.vers_out(session, p) for p in service.mes_patients(session, moi)]


@router.get("/{patient_id}", summary="Un patient", response_model=PatientOut, responses={**ERREURS_ROLE, **INTROUVABLE})
def obtenir(session: SessionDep, moi: NutritionnisteCourant, patient_id: int = PATIENT_ID) -> PatientOut:
    """Un patient suivi par la diététicienne connectée, avec son dossier."""
    return service.vers_out(session, service.obtenir(session, moi, patient_id))


@router.post(
    "/{patient_id}/prise-en-charge",
    summary="Prendre un patient en charge",
    response_model=PatientOut,
    responses={
        **ERREURS_ROLE,
        404: {"model": ErreurOut, "description": "Pas de demande de suivi pour ce compte."},
        409: {"model": ErreurOut, "description": "Une autre diététicienne a déjà pris ce patient en charge."},
        422: {"model": ErreurOut, "description": "Dossier incomplet ou incohérent (objectifs, régimes…)."},
    },
)
def prendre_en_charge(
    session: SessionDep, moi: NutritionnisteCourant, dossier: DossierIn, patient_id: int = PATIENT_ID
) -> PatientOut:
    """La diététicienne prend en charge un patient qui a demandé un suivi, en remplissant son dossier
    (régimes, allergènes, objectifs…). À partir de là, c'est elle qui compose ses semaines."""
    return service.vers_out(session, service.prendre_en_charge(session, moi, patient_id, dossier))


@router.put(
    "/{patient_id}/dossier",
    summary="Modifier le dossier d'un patient",
    response_model=PatientOut,
    responses={**ERREURS_ROLE, **INTROUVABLE, 422: {"model": ErreurOut, "description": "Dossier incomplet ou incohérent."}},
)
def modifier_dossier(
    session: SessionDep, moi: NutritionnisteCourant, dossier: DossierIn, patient_id: int = PATIENT_ID
) -> PatientOut:
    """Remplace le dossier. Les semaines déjà commandées ne changent pas ; les suivantes seront vérifiées
    avec le nouveau dossier."""
    return service.vers_out(session, service.modifier_dossier(session, moi, patient_id, dossier))


@router.post(
    "/{patient_id}/fin-de-suivi",
    summary="Arrêter le suivi d'un patient",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={**ERREURS_ROLE, **INTROUVABLE},
)
def terminer_suivi(session: SessionDep, moi: NutritionnisteCourant, patient_id: int = PATIENT_ID) -> Response:
    """Le patient compose de nouveau lui-même ses semaines et revient dans les demandes de suivi.
    Les semaines que la diététicienne avait commandées et qui ne sont pas encore livrées sont annulées."""
    service.terminer_suivi(session, moi, patient_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get(
    "/{patient_id}/programmes",
    summary="Semaines d'un patient",
    response_model=list[CommandeOut],
    responses={**ERREURS_ROLE, **INTROUVABLE},
)
def programmes(session: SessionDep, moi: NutritionnisteCourant, patient_id: int = PATIENT_ID) -> list[CommandeOut]:
    """Toutes les commandes du patient, la semaine la plus récente d'abord : celles composées par la
    diététicienne (`nutritionniste_id` renseigné) et celles que le patient a passées lui-même avant."""
    return [CommandeOut.model_validate(c) for c in service.programmes(session, moi, patient_id)]


@router.post(
    "/{patient_id}/programmes",
    summary="Composer et commander une semaine",
    response_model=CommandeOut,
    status_code=status.HTTP_201_CREATED,
    responses={
        **ERREURS_ROLE, **INTROUVABLE,
        422: {"model": ErreurOut, "description": "Règles non respectées : chacune est listée dans `erreurs`."},
    },
)
def creer_programme(
    session: SessionDep, moi: NutritionnisteCourant, donnees: ProgrammeIn, patient_id: int = PATIENT_ID
) -> CommandeOut:
    """Enregistrer la semaine la commande pour le patient (statut `validee`), sans budget.
    Règles : un des 4 prochains lundis, une seule semaine par patient et par lundi, au moins un plat,
    chaque plat servi à ce créneau, adapté à tous les régimes du dossier, sans allergène du patient,
    au plus une fois par créneau et par jour, portions ajustables entre la moitié et le double du standard."""
    return CommandeOut.model_validate(service.creer_programme(session, moi, patient_id, donnees))


@router.get(
    "/{patient_id}/programmes/{commande_id}",
    summary="Une semaine d'un patient",
    response_model=CommandeOut,
    responses={**ERREURS_ROLE, 404: {"model": ErreurOut, "description": "Patient ou semaine introuvable."}},
)
def programme(
    session: SessionDep, moi: NutritionnisteCourant, patient_id: int = PATIENT_ID, commande_id: int = PROGRAMME_ID
) -> CommandeOut:
    """Une commande du patient, avec ses plats et leurs portions."""
    return CommandeOut.model_validate(service.programme(session, moi, patient_id, commande_id))


@router.put(
    "/{patient_id}/programmes/{commande_id}",
    summary="Modifier une semaine",
    response_model=CommandeOut,
    responses={
        **ERREURS_ROLE,
        404: {"model": ErreurOut, "description": "Patient ou semaine introuvable."},
        409: {"model": ErreurOut, "description": "Semaine livrée ou annulée, ou commandée par le patient lui-même."},
        422: {"model": ErreurOut, "description": "Règles non respectées : chacune est listée dans `erreurs`."},
    },
)
def modifier_programme(
    session: SessionDep, moi: NutritionnisteCourant, donnees: ProgrammeIn,
    patient_id: int = PATIENT_ID, commande_id: int = PROGRAMME_ID,
) -> CommandeOut:
    """Remplace le contenu d'une semaine pas encore livrée, avec les mêmes règles."""
    return CommandeOut.model_validate(service.modifier_programme(session, moi, patient_id, commande_id, donnees))


@router.delete(
    "/{patient_id}/programmes/{commande_id}",
    summary="Supprimer une semaine",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={
        **ERREURS_ROLE,
        404: {"model": ErreurOut, "description": "Patient ou semaine introuvable."},
        409: {"model": ErreurOut, "description": "Semaine déjà livrée, ou commandée par le patient lui-même."},
    },
)
def supprimer_programme(
    session: SessionDep, moi: NutritionnisteCourant, patient_id: int = PATIENT_ID, commande_id: int = PROGRAMME_ID
) -> Response:
    """Une semaine pas encore livrée est retirée : elle ne sera pas livrée."""
    service.supprimer_programme(session, moi, patient_id, commande_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
