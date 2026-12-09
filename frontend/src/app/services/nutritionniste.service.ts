import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { Utilisateur } from '../models/auth.model';

/**
 * Administrator side: dietitian accounts and their validation (/api/nutritionnistes).
 * The list is a signal; validating or refusing replaces the account with the API's answer.
 */
@Injectable({ providedIn: 'root' })
export class NutritionnisteService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/nutritionnistes`;

  private readonly _comptes = signal<Utilisateur[]>([]);

  /** Waiting accounts first (order given by the API). */
  readonly comptes = this._comptes.asReadonly();
  readonly enAttente = computed(() => this._comptes().filter((c) => c.statut === 'en_attente').length);

  charger(): Observable<Utilisateur[]> {
    return this.http.get<Utilisateur[]>(this.url).pipe(tap((liste) => this._comptes.set(liste)));
  }

  valider(id: number): Observable<Utilisateur> {
    return this.http.post<Utilisateur>(`${this.url}/${id}/validation`, null).pipe(tap((c) => this.remplacer(c)));
  }

  /** Also ends the follow-up of her patients, if she had any (done by the API). */
  refuser(id: number): Observable<Utilisateur> {
    return this.http.post<Utilisateur>(`${this.url}/${id}/refus`, null).pipe(tap((c) => this.remplacer(c)));
  }

  private remplacer(compte: Utilisateur): void {
    this._comptes.update((liste) => liste.map((c) => (c.id === compte.id ? compte : c)));
  }
}
