import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Observable, forkJoin, map, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { DemandeSuivi, Patient, PatientSaisie } from '../models/patient.model';
import { AuthService } from './auth.service';
import { StockageService } from './stockage.service';

/** API answer: the account, and the file (null for a request nobody has taken yet). */
interface PatientApi extends DemandeSuivi {
  dossier: (PatientSaisie & { creeLe: string; modifieLe: string | null }) | null;
}

/**
 * The logged-in dietitian's patients and the follow-up requests (/api/patients).
 * Patients are client accounts: the dietitian doesn't create or delete them, she takes in charge a
 * patient who asked for it (by filling in their file), changes the file, or ends the follow-up.
 * Loaded when a dietitian logs in, emptied on logout.
 */
@Injectable({ providedIn: 'root' })
export class PatientService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly url = `${environment.apiUrl}/patients`;

  private readonly _patients = signal<Patient[]>([]);
  private readonly _demandes = signal<DemandeSuivi[]>([]);
  private readonly _charge = signal(false);

  /** Sorted by last name, then first name (order given by the API). */
  readonly patients = this._patients.asReadonly();
  /** Oldest request first. */
  readonly demandes = this._demandes.asReadonly();
  readonly charge = this._charge.asReadonly();

  constructor() {
    // Patients used to be typed in by the dietitian and kept in the browser; they are accounts now.
    inject(StockageService).effacer('patients');
    effect(() => {
      if (this.auth.estNutritionniste()) {
        this.charger().subscribe({ error: () => this._charge.set(true) });
      } else {
        this._patients.set([]);
        this._demandes.set([]);
        this._charge.set(false);
      }
    });
  }

  charger(): Observable<void> {
    return forkJoin([
      this.http.get<PatientApi[]>(this.url),
      this.http.get<PatientApi[]>(`${this.url}/demandes`),
    ]).pipe(
      map(([patients, demandes]) => {
        this._patients.set(patients.flatMap(versPatient));
        this._demandes.set(demandes.map(versDemande));
        this._charge.set(true);
      }),
    );
  }

  parId(id: number): Patient | undefined {
    return this._patients().find((p) => p.id === id);
  }

  demandeParId(id: number): DemandeSuivi | undefined {
    return this._demandes().find((d) => d.id === id);
  }

  /** The patient leaves the requests and joins the dietitian's patients. */
  prendreEnCharge(id: number, saisie: PatientSaisie): Observable<Patient> {
    return this.http.post<PatientApi>(`${this.url}/${id}/prise-en-charge`, this.copier(saisie)).pipe(
      map((reponse) => versPatient(reponse)[0]),
      tap((patient) => {
        this._demandes.update((liste) => liste.filter((d) => d.id !== id));
        this._patients.update((liste) => trier([...liste, patient]));
      }),
    );
  }

  modifier(id: number, saisie: PatientSaisie): Observable<Patient> {
    return this.http.put<PatientApi>(`${this.url}/${id}/dossier`, this.copier(saisie)).pipe(
      map((reponse) => versPatient(reponse)[0]),
      tap((patient) => this._patients.update((liste) => liste.map((p) => (p.id === id ? patient : p)))),
    );
  }

  /**
   * The patient composes their own weeks again (the API cancels the weeks not delivered yet) and,
   * since they still want a dietitian, goes back to the requests: both lists are reloaded.
   */
  terminerSuivi(id: number): Observable<void> {
    return this.http.post<void>(`${this.url}/${id}/fin-de-suivi`, null).pipe(tap(() => this.charger().subscribe()));
  }

  /** Copy with trimmed text, so the request never shares arrays with the form value. */
  private copier(saisie: PatientSaisie): PatientSaisie {
    return {
      ...saisie,
      notes: saisie.notes.trim(),
      regimes: [...saisie.regimes],
      allergenes: [...saisie.allergenes],
      alimentsExclus: [...saisie.alimentsExclus],
      objectifs: { ...saisie.objectifs },
    };
  }
}

function versDemande(p: PatientApi): DemandeSuivi {
  return { id: p.id, prenom: p.prenom, nom: p.nom, email: p.email, telephone: p.telephone, adresse: p.adresse, inscritLe: p.inscritLe };
}

/** Flattens account + file; a patient without a file (can't happen for a followed one) is skipped. */
function versPatient(p: PatientApi): Patient[] {
  return p.dossier ? [{ ...versDemande(p), ...p.dossier }] : [];
}

function trier(liste: Patient[]): Patient[] {
  return [...liste].sort((a, b) => a.nom.localeCompare(b.nom, 'fr') || a.prenom.localeCompare(b.prenom, 'fr'));
}
