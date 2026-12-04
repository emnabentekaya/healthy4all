import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, of, switchMap, tap, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { Aliment, AlimentSaisie } from '../models/aliment.model';
import { CRENEAUX, Creneau, Plat, PlatSaisie } from '../models/plat.model';
import { AlimentService, normaliser } from './aliment.service';
import { CommandeService } from './commande.service';
import { StockageService } from './stockage.service';

export interface GroupeCreneau {
  creneau: Creneau;
  plats: Plat[];
}

/** Grams of carbohydrate in one "portion de glucides", the unit used for insulin dosing. */
export const GRAMMES_PAR_PORTION_GLUCIDES = 10;

/**
 * The meal catalogue: read by everyone, created / changed / deleted by the admin.
 *
 * Data comes from our API (GET/POST/PUT/DELETE /api/plats); its address comes from the
 * environment files, never written here. The catalogue is kept in a signal, updated with the
 * API's answers, so every page sees the same list without asking again. The API owns the rules
 * (unique names, calculated nutrition, saturated fat): the checks below only give the admin
 * an immediate answer in the forms.
 */
@Injectable({ providedIn: 'root' })
export class PlatService {
  private readonly http = inject(HttpClient);
  private readonly stockage = inject(StockageService);
  private readonly commandeService = inject(CommandeService);
  private readonly alimentService = inject(AlimentService);

  private readonly url = `${environment.apiUrl}/plats`;

  // Private writable signals, exposed read-only: only this service can change the catalogue.
  private readonly _plats = signal<Plat[]>([]);
  private readonly _chargement = signal(true);
  private readonly _erreur = signal<string | null>(null);

  readonly plats = this._plats.asReadonly();
  /** True until both the meals and the foods are loaded: dislikes and portions need the foods. */
  readonly chargement = computed(() => this._chargement() || this.alimentService.chargement());
  readonly erreur = this._erreur.asReadonly();

  /** Ids of the diets that have at least one meal, derived from the data rather than hard-coded. */
  readonly regimesDisponibles = computed(
    () => new Set(this._plats().flatMap((plat) => plat.regimes)),
  );

  /** Cuisines already used, suggested in the admin form so the spelling stays consistent. */
  readonly cuisines = computed(() =>
    [...new Set(this._plats().map((plat) => plat.cuisine))].sort((a, b) => a.localeCompare(b, 'fr')),
  );

  constructor() {
    // Before the API, an admin's changes were kept in the browser: that copy is obsolete now.
    this.stockage.effacer('plats');
    this.charger().subscribe({ error: () => undefined }); // the error is shown through `erreur`
  }

  // ------------------------------------------------------------------ Read

  parRegime(regimeId: string): Plat[] {
    return this._plats().filter((plat) => this.estCompatible(plat, regimeId));
  }

  parSlug(slug: string): Plat | undefined {
    return this._plats().find((plat) => plat.slug === slug);
  }

  parId(id: number): Plat | undefined {
    return this._plats().find((plat) => plat.id === id);
  }

  estCompatible(plat: Plat, regimeId: string): boolean {
    return plat.regimes.includes(regimeId);
  }

  /** Allergens of the meal that the client excluded (empty list = safe for them). */
  allergenesExclus(plat: Plat, exclus: string[]): string[] {
    return plat.allergenes.filter((allergene) => exclus.includes(allergene));
  }

  /** Names of the foods the client doesn't like that this meal contains. */
  alimentsNonAimes(plat: Plat, alimentsExclus: string[]): string[] {
    return this.alimentService.famillesDans(plat, alimentsExclus).map((fa) => fa.nom);
  }

  /**
   * Meals the client may eat: right diet, none of their excluded allergens (health)
   * and none of the foods they don't like (taste).
   */
  adaptes(regimeId: string, exclus: string[], alimentsExclus: string[] = []): Plat[] {
    return this.parRegime(regimeId).filter(
      (plat) =>
        !this.allergenesExclus(plat, exclus).length &&
        !this.alimentService.famillesDans(plat, alimentsExclus).length,
    );
  }

  /**
   * Same as adaptes() for a patient who may follow several diets (e.g. diabetes type 2 and
   * menopause): the meal must suit every one of them.
   */
  adaptesA(regimes: string[], exclus: string[], alimentsExclus: string[] = []): Plat[] {
    return this._plats().filter(
      (plat) =>
        regimes.length > 0 &&
        regimes.every((r) => this.estCompatible(plat, r)) &&
        !this.allergenesExclus(plat, exclus).length &&
        !this.alimentService.famillesDans(plat, alimentsExclus).length,
    );
  }

  /** Splits a list into one group per slot, in the order of the day. Empty slots are dropped. */
  grouperParCreneau(plats: Plat[]): GroupeCreneau[] {
    return CRENEAUX.map((creneau) => ({
      creneau,
      plats: plats.filter((plat) => plat.creneaux.includes(creneau)),
    })).filter((groupe) => groupe.plats.length > 0);
  }

  /** Carb portions, rounded to the half, for people with diabetes who count carbs. */
  portionsGlucides(plat: Plat): number {
    return Math.round((plat.macros.glucides / GRAMMES_PAR_PORTION_GLUCIDES) * 2) / 2;
  }

  /** Is this name free? Compared without case or accents ("Salade" = "salade"). */
  nomDisponible(nom: string, saufId: number | null = null): boolean {
    const cherche = normaliser(nom);
    return !this._plats().some((plat) => plat.id !== saufId && normaliser(plat.nom) === cherche);
  }

  // ------------------------------------------------------------------ Admin: create, update, delete

  /** POST /api/plats. The API calculates the nutrition and the slug, then the catalogue is updated. */
  creer(saisie: PlatSaisie): Observable<Plat> {
    return this.http
      .post<Plat>(this.url, saisie)
      .pipe(tap((plat) => this._plats.update((liste) => [...liste, plat])));
  }

  /**
   * PUT /api/plats/:id. The API keeps the slug: it is the meal's URL, and changing it would break
   * links already shared. Orders keep the price they were placed at (LigneCommande.prixUnitaire),
   * so a new price only applies to future orders.
   */
  modifier(id: number, saisie: PlatSaisie): Observable<Plat> {
    return this.http
      .put<Plat>(`${this.url}/${id}`, saisie)
      .pipe(tap((plat) => this._plats.update((liste) => liste.map((p) => (p.id === id ? plat : p)))));
  }

  /**
   * Business rule: a meal in an order still to deliver can't be deleted (the kitchen needs it).
   * Orders are still kept in the browser, so this rule is checked here until they move to the API.
   */
  peutSupprimer(id: number): boolean {
    return !this.commandeService
      .commandes()
      .some((c) => c.statut === 'validee' && c.lignes.some((l) => l.platId === id));
  }

  supprimer(id: number): Observable<void> {
    const plat = this.parId(id);
    if (plat && !this.peutSupprimer(id)) {
      return throwError(() => new Error(`« ${plat.nom} » fait partie d'une commande à livrer : il ne peut pas être supprimé.`));
    }
    return this.http
      .delete<void>(`${this.url}/${id}`)
      .pipe(tap(() => this._plats.update((liste) => liste.filter((p) => p.id !== id))));
  }

  // ------------------------------------------------------------------ Admin: foods

  /** Meals whose recipe uses this food. */
  platsAvecAliment(alimentId: string): Plat[] {
    return this._plats().filter((p) => p.ingredients.some((i) => i.alimentId === alimentId));
  }

  /**
   * Creates (id null) or changes a food through the API. When a food changes, the API recalculates
   * every meal that uses it (and refuses the change if one would exceed 5 g of saturated fat),
   * so the catalogue is read again afterwards.
   */
  enregistrerAliment(id: string | null, saisie: AlimentSaisie): Observable<{ aliment: Aliment; platsRecalcules: number }> {
    if (id === null) {
      return this.alimentService.creer(saisie).pipe(map((aliment) => ({ aliment, platsRecalcules: 0 })));
    }
    return this.alimentService.modifier(id, saisie).pipe(
      switchMap((resultat) =>
        resultat.platsRecalcules ? this.charger().pipe(map(() => resultat)) : of(resultat),
      ),
    );
  }

  /** The API refuses to delete a food still used in a recipe (409, with the meals named). */
  supprimerAliment(alimentId: string): Observable<void> {
    return this.alimentService.supprimer(alimentId);
  }

  // ------------------------------------------------------------------ Loading

  /** GET /api/plats: the whole catalogue, with ingredients and calculated nutrition. */
  private charger(): Observable<Plat[]> {
    this._chargement.set(true);
    this._erreur.set(null);
    return this.http.get<Plat[]>(this.url).pipe(
      tap({
        next: (plats) => {
          this._plats.set(plats);
          this._chargement.set(false);
        },
        error: () => {
          this._erreur.set('Impossible de charger les plats. Réessayez dans un instant.');
          this._chargement.set(false);
        },
      }),
    );
  }
}
