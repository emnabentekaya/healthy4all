import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { StatutCommande } from '../models/commande.model';
import { LigneProgramme, Programme } from '../models/programme.model';
import { StockageService } from './stockage.service';

/** An order of the patient as the API returns it (theirs, or a week composed by a dietitian). */
interface CommandeApi {
  id: number;
  utilisateurId: number;
  nutritionnisteId: number | null;
  semaineDu: string;
  statut: StatutCommande;
  total: number;
  creeLe: string;
  modifieLe: string | null;
  lignes: (Omit<LigneProgramme, 'platId'> & { platId: number | null })[];
}

/**
 * Weekly meal plans written by the dietitian, through the API (/api/patients/:id/programmes):
 * create, read, update, delete. Saving a week orders it for the patient.
 * The API returns every order of the patient: the weeks the patient ordered themselves are kept
 * apart, only to know which Mondays are taken.
 */
@Injectable({ providedIn: 'root' })
export class ProgrammeService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/patients`;

  /** Per patient: the dietitian's weeks, and the Mondays already ordered (by anyone). */
  private readonly _programmes = signal<Record<number, Programme[]>>({});
  private readonly _semainesPrises = signal<Record<number, { id: number; semaineDu: string }[]>>({});

  /** Read by computed() in pages, so they update when a patient's list arrives or changes. */
  readonly programmes = this._programmes.asReadonly();

  constructor() {
    // Plans used to be kept in the browser.
    inject(StockageService).effacer('programmes');
  }

  charger(patientId: number): Observable<Programme[]> {
    return this.http.get<CommandeApi[]>(`${this.url}/${patientId}/programmes`).pipe(
      map((commandes) => {
        this._semainesPrises.update((t) => ({
          ...t,
          [patientId]: commandes.filter((c) => c.statut !== 'annulee').map((c) => ({ id: c.id, semaineDu: c.semaineDu })),
        }));
        return commandes.filter((c) => c.nutritionnisteId !== null).map((c) => versProgramme(c, patientId));
      }),
      tap((programmes) => this._programmes.update((t) => ({ ...t, [patientId]: programmes }))),
    );
  }

  parId(id: number): Programme | undefined {
    return Object.values(this._programmes()).flat().find((p) => p.id === id);
  }

  /** Plans of one patient, most recent week first (loaded with charger). */
  duPatient(patientId: number): Programme[] {
    return [...(this._programmes()[patientId] ?? [])].sort((a, b) => b.semaineDu.localeCompare(a.semaineDu));
  }

  /**
   * Business rule: one week per patient and Monday (the kitchen prepares one week per person),
   * whoever ordered it. The API checks it again.
   */
  semaineLibre(patientId: number, semaineDu: string, saufId: number | null = null): boolean {
    return !(this._semainesPrises()[patientId] ?? []).some((s) => s.semaineDu === semaineDu && s.id !== saufId);
  }

  creer(patientId: number, semaineDu: string, lignes: LigneProgramme[]): Observable<Programme> {
    return this.http
      .post<CommandeApi>(`${this.url}/${patientId}/programmes`, { semaineDu, lignes: versApi(lignes) })
      .pipe(map((c) => versProgramme(c, patientId)), tap((p) => this.garder(p)));
  }

  modifier(patientId: number, id: number, semaineDu: string, lignes: LigneProgramme[]): Observable<Programme> {
    return this.http
      .put<CommandeApi>(`${this.url}/${patientId}/programmes/${id}`, { semaineDu, lignes: versApi(lignes) })
      .pipe(map((c) => versProgramme(c, patientId)), tap((p) => this.garder(p)));
  }

  supprimer(patientId: number, id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${patientId}/programmes/${id}`).pipe(
      tap(() => {
        this._programmes.update((t) => ({ ...t, [patientId]: (t[patientId] ?? []).filter((p) => p.id !== id) }));
        this._semainesPrises.update((t) => ({ ...t, [patientId]: (t[patientId] ?? []).filter((s) => s.id !== id) }));
      }),
    );
  }

  private garder(programme: Programme): void {
    const id = programme.patientId;
    this._programmes.update((t) => ({
      ...t,
      [id]: [...(t[id] ?? []).filter((p) => p.id !== programme.id), programme],
    }));
    this._semainesPrises.update((t) => ({
      ...t,
      [id]: [...(t[id] ?? []).filter((s) => s.id !== programme.id), { id: programme.id, semaineDu: programme.semaineDu }],
    }));
  }
}

function versApi(lignes: LigneProgramme[]) {
  return lignes.map(({ jour, creneau, platId, proteine, glucide }) => ({ jour, creneau, platId, proteine, glucide }));
}

function versProgramme(c: CommandeApi, patientId: number): Programme {
  return {
    id: c.id,
    patientId,
    semaineDu: c.semaineDu,
    statut: c.statut,
    total: c.total,
    creeLe: c.creeLe,
    modifieLe: c.modifieLe,
    // A meal removed from the catalogue since (platId null) can't be shown in the composer.
    lignes: c.lignes.flatMap((l) =>
      l.platId === null ? [] : [{ jour: l.jour, creneau: l.creneau, platId: l.platId, proteine: l.proteine, glucide: l.glucide }],
    ),
  };
}
