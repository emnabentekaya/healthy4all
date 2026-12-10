import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { Commande, LigneCommande } from '../models/commande.model';
import { AuthService } from './auth.service';
import { StockageService } from './stockage.service';

/** What the composer sends: no price, no total, the API takes them from the catalogue. */
export interface DonneesCommande {
  regimeId: string;
  budget: number;
  allergenesExclus: string[];
  lignes: Pick<LigneCommande, 'jour' | 'creneau' | 'platId' | 'quantite'>[];
}

/** API line: platId is null when an admin removed the meal from the catalogue since. */
type LigneApi = Omit<LigneCommande, 'platId'> & { platId: number | null };
type CommandeApi = Omit<Commande, 'lignes'> & { lignes: LigneApi[] };

/**
 * The logged-in client's orders, through the API (/api/commandes): create, read, update, cancel,
 * delete. It includes the weeks a dietitian composed for them (nutritionnisteId set), which they
 * can read but not change. The list is reloaded on every login and emptied on logout.
 */
@Injectable({ providedIn: 'root' })
export class CommandeService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly url = `${environment.apiUrl}/commandes`;

  private readonly _commandes = signal<Commande[]>([]);
  private readonly _charge = signal(false);

  /** Most recent first. */
  readonly commandes = computed(() =>
    [...this._commandes()].sort((a, b) => b.creeLe.localeCompare(a.creeLe)),
  );
  /** False until the first answer: pages wait before saying "order not found". */
  readonly charge = this._charge.asReadonly();

  constructor() {
    // Orders used to be kept in the browser; they live in the database now.
    inject(StockageService).effacer('commandes');
    effect(() => {
      const utilisateur = this.auth.utilisateur();
      if (utilisateur?.role === 'client') {
        this.recharger().subscribe({ error: () => this._charge.set(true) });
      } else {
        this._commandes.set([]);
        this._charge.set(!utilisateur);
      }
    });
  }

  recharger(): Observable<CommandeApi[]> {
    return this.http.get<CommandeApi[]>(this.url).pipe(
      tap((liste) => {
        this._commandes.set(liste.map(versCommande));
        this._charge.set(true);
      }),
    );
  }

  parId(id: number): Commande | undefined {
    return this._commandes().find((commande) => commande.id === id);
  }

  /**
   * Business rule: only an order that is placed but not delivered or cancelled can change, and
   * only by whoever composed it (a dietitian's week is changed by the dietitian).
   */
  estModifiable(commande: Commande): boolean {
    return commande.statut === 'validee' && commande.nutritionnisteId === null;
  }

  creer(donnees: DonneesCommande): Observable<Commande> {
    return this.ecrire(this.http.post<CommandeApi>(this.url, corps(donnees)));
  }

  modifier(id: number, donnees: DonneesCommande): Observable<Commande> {
    return this.ecrire(this.http.put<CommandeApi>(`${this.url}/${id}`, corps(donnees)));
  }

  annuler(id: number): Observable<Commande> {
    return this.ecrire(this.http.post<CommandeApi>(`${this.url}/${id}/annulation`, null));
  }

  /** Only cancelled orders can be deleted: a placed or delivered order stays in the history. */
  supprimer(id: number): Observable<void> {
    return this.http
      .delete<void>(`${this.url}/${id}`)
      .pipe(tap(() => this._commandes.update((liste) => liste.filter((c) => c.id !== id))));
  }

  /** Puts the API's answer in the list (replacing the old copy), so every page sees it at once. */
  private ecrire(requete: Observable<CommandeApi>): Observable<Commande> {
    return requete.pipe(
      map(versCommande),
      tap((commande) =>
        this._commandes.update((liste) => [...liste.filter((c) => c.id !== commande.id), commande]),
      ),
    );
  }
}

function corps(donnees: DonneesCommande) {
  return {
    regimeId: donnees.regimeId,
    budget: donnees.budget,
    allergenesExclus: donnees.allergenesExclus,
    lignes: donnees.lignes.map(({ jour, creneau, platId, quantite }) => ({ jour, creneau, platId, quantite })),
  };
}

/** A line whose meal was removed from the catalogue keeps its name and price; it gets platId 0,
 * which no meal has, so displays fall back to the saved name. */
function versCommande(commande: CommandeApi): Commande {
  return { ...commande, lignes: commande.lignes.map((l) => ({ ...l, platId: l.platId ?? 0 })) };
}
