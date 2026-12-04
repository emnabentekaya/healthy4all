import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  Aliment,
  AlimentSaisie,
  CATEGORIES_ALIMENTS,
  CategorieAliment,
  FamilleAliment,
  Nutriments,
} from '../models/aliment.model';
import { Ingredient, MACROS_CLES, MICROS_CLES, Macros, Micros, Plat } from '../models/plat.model';
import { StockageService } from './stockage.service';

const f = (categorie: CategorieAliment, id: string, nom: string): FamilleAliment => ({ id, nom, categorie });

/**
 * What a person can say they don't like. Reference data, like the diets in RegimeService.
 * Every family below is used by at least one food of aliments.json, except "Noix de coco" and
 * "Fromage râpé", kept because people may still exclude them.
 */
const FAMILLES: FamilleAliment[] = [
  f('legumes', 'tomate', 'Tomate'),
  f('legumes', 'concombre', 'Concombre'),
  f('legumes', 'poivron', 'Poivron'),
  f('legumes', 'oignon', 'Oignon'),
  f('legumes', 'ail', 'Ail'),
  f('legumes', 'carotte', 'Carotte'),
  f('legumes', 'courgette', 'Courgette'),
  f('legumes', 'aubergine', 'Aubergine'),
  f('legumes', 'chou', 'Chou (rouge, kale…)'),
  f('legumes', 'chou-fleur', 'Chou-fleur'),
  f('legumes', 'epinard', 'Épinards'),
  f('legumes', 'brocoli', 'Brocoli'),
  f('legumes', 'fenouil', 'Fenouil'),
  f('legumes', 'navet', 'Navet'),
  f('legumes', 'celeri', 'Céleri'),
  f('legumes', 'radis', 'Radis'),
  f('legumes', 'betterave', 'Betterave'),
  f('legumes', 'roquette', 'Roquette'),
  f('legumes', 'salade-verte', 'Salade verte'),
  f('legumes', 'pois-gourmand', 'Pois gourmands'),
  f('legumes', 'patate-douce', 'Patate douce'),
  f('legumes', 'pomme-de-terre', 'Pomme de terre'),
  f('legumes', 'avocat', 'Avocat'),
  f('legumes', 'olive', 'Olives'),
  f('legumes', 'algue', 'Algues'),

  f('fruits', 'citron', 'Citron'),
  f('fruits', 'orange', 'Orange'),
  f('fruits', 'pomme', 'Pomme'),
  f('fruits', 'banane', 'Banane'),
  f('fruits', 'kiwi', 'Kiwi'),
  f('fruits', 'mangue', 'Mangue'),
  f('fruits', 'fruits-rouges', 'Fruits rouges'),
  f('fruits', 'datte', 'Dattes'),
  f('fruits', 'coco', 'Noix de coco'),

  f('viandes-poissons', 'poulet', 'Poulet'),
  f('viandes-poissons', 'dinde', 'Dinde'),
  f('viandes-poissons', 'boeuf', 'Bœuf'),
  f('viandes-poissons', 'daurade', 'Daurade'),
  f('viandes-poissons', 'loup', 'Loup (bar)'),
  f('viandes-poissons', 'saumon', 'Saumon'),
  f('viandes-poissons', 'sardine', 'Sardines'),
  f('viandes-poissons', 'crevette', 'Crevettes'),

  f('laitiers-oeufs', 'oeuf', 'Œufs'),
  f('laitiers-oeufs', 'lait', 'Lait'),
  f('laitiers-oeufs', 'lben', 'Lben'),
  f('laitiers-oeufs', 'yaourt', 'Yaourt et skyr'),
  f('laitiers-oeufs', 'fromage-blanc', 'Fromage blanc'),
  f('laitiers-oeufs', 'feta', 'Feta'),
  f('laitiers-oeufs', 'ricotta', 'Ricotta'),
  f('laitiers-oeufs', 'parmesan', 'Parmesan'),
  f('laitiers-oeufs', 'fromage-rape', 'Fromage râpé'),

  f('cereales', 'avoine', 'Avoine'),
  f('cereales', 'orge', 'Orge'),
  f('cereales', 'pain', 'Pain'),
  f('cereales', 'pates', 'Pâtes et nouilles'),
  f('cereales', 'boulgour', 'Boulgour'),
  f('cereales', 'frik', 'Frik (blé vert)'),
  f('cereales', 'riz', 'Riz'),
  f('cereales', 'quinoa', 'Quinoa'),

  f('legumineuses', 'pois-chiche', 'Pois chiches'),
  f('legumineuses', 'lentille', 'Lentilles'),
  f('legumineuses', 'haricot', 'Haricots (blancs, rouges, noirs)'),
  f('legumineuses', 'feve', 'Fèves'),
  f('legumineuses', 'soja', 'Soja, tofu, edamame'),

  f('noix-graines', 'amande', 'Amandes'),
  f('noix-graines', 'noix', 'Noix'),
  f('noix-graines', 'noisette', 'Noisettes'),
  f('noix-graines', 'sesame', 'Sésame et tahini'),
  f('noix-graines', 'chia', 'Graines de chia'),
  f('noix-graines', 'lin', 'Graines de lin'),
  f('noix-graines', 'courge', 'Graines de courge'),

  f('herbes-epices', 'persil', 'Persil'),
  f('herbes-epices', 'coriandre', 'Coriandre'),
  f('herbes-epices', 'menthe', 'Menthe'),
  f('herbes-epices', 'basilic', 'Basilic'),
  f('herbes-epices', 'thym', 'Thym'),
  f('herbes-epices', 'romarin', 'Romarin'),
  f('herbes-epices', 'origan', 'Origan'),
  f('herbes-epices', 'laurier', 'Laurier'),
  f('herbes-epices', 'cumin', 'Cumin'),
  f('herbes-epices', 'paprika', 'Paprika'),
  f('herbes-epices', 'curcuma', 'Curcuma'),
  f('herbes-epices', 'gingembre', 'Gingembre'),
  f('herbes-epices', 'cannelle', 'Cannelle'),
  f('herbes-epices', 'carvi', 'Carvi'),
  f('herbes-epices', 'harissa', 'Harissa et piment'),
  f('herbes-epices', 'garam-masala', 'Garam masala'),
  f('herbes-epices', 'fenugrec', 'Fenugrec'),
  f('herbes-epices', 'anis', 'Anis'),
  f('herbes-epices', 'sumac', 'Sumac'),
  f('herbes-epices', 'tabel', 'Tabel'),
  f('herbes-epices', 'vanille', 'Vanille'),
  f('herbes-epices', 'fleur-oranger', "Fleur d'oranger"),

  f('autres', 'huile-olive', "Huile d'olive"),
  f('autres', 'chocolat', 'Chocolat et cacao'),
  f('autres', 'erythritol', 'Érythritol (édulcorant)'),
  f('autres', 'levure', 'Levure'),
];

/** Grams-and-decimals display rule: integers for kcal and most micros, one decimal for the rest. */
const UNE_DECIMALE = new Set<string>(['proteines', 'glucides', 'sucres', 'fibres', 'lipides', 'graissesSaturees', 'fer', 'vitamineD']);

function arrondir(cle: string, valeur: number): number {
  return UNE_DECIMALE.has(cle) ? Math.round(valeur * 10) / 10 : Math.round(valeur);
}

/** Lower case, no accents, œ → oe, single spaces: "  Bœuf  Haché" → "boeuf hache". */
export function normaliser(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Foods and their nutrition values (the `Aliment` entity), and the families people can dislike.
 *
 * Foods come from our API (GET/POST/PUT/DELETE /api/aliments). Values per 100 g are estimates in
 * the spirit of the Ciqual table (ANSES) and USDA FoodData Central, to be checked against Ciqual.
 * Saving or deleting a food affects the meals that use it, so pages go through PlatService
 * (enregistrerAliment / supprimerAliment), which calls the methods below and reloads the meals.
 */
@Injectable({ providedIn: 'root' })
export class AlimentService {
  private readonly http = inject(HttpClient);
  private readonly stockage = inject(StockageService);
  private readonly url = `${environment.apiUrl}/aliments`;

  private readonly familles = [...FAMILLES].sort((x, y) => x.nom.localeCompare(y.nom, 'fr'));

  private readonly _aliments = signal<Aliment[]>([]);
  private readonly _chargement = signal(true);

  /** Foods sorted by name. */
  readonly aliments = this._aliments.asReadonly();
  readonly chargement = this._chargement.asReadonly();

  private readonly index = computed(() => new Map(this._aliments().map((al) => [al.id, al])));

  /** Foods grouped for a drop-down (one <optgroup> per category). */
  readonly alimentsParCategorie = computed(() =>
    CATEGORIES_ALIMENTS.map((c) => ({ ...c, aliments: this._aliments().filter((al) => al.categorie === c.id) }))
      .filter((g) => g.aliments.length),
  );

  constructor() {
    // Before the API, an admin's changes were kept in the browser: that copy is obsolete now.
    this.stockage.effacer('aliments');
    this.http.get<Aliment[]>(this.url).subscribe({
      next: (aliments) => {
        this._aliments.set(this.trier(aliments));
        this._chargement.set(false);
      },
      error: () => this._chargement.set(false),
    });
  }

  // ------------------------------------------------------------------ Admin: create, update, delete

  /** Is this name free? Compared without case or accents ("Épinards" = "epinards"). The API checks again. */
  nomDisponible(nom: string, saufId: string | null = null): boolean {
    const cherche = normaliser(nom);
    return !this._aliments().some((al) => al.id !== saufId && normaliser(al.nom) === cherche);
  }

  /** POST /api/aliments. The API makes the id from the name ("Lentilles corail cuites" → "lentilles-corail-cuites"). */
  creer(saisie: AlimentSaisie): Observable<Aliment> {
    return this.http
      .post<Aliment>(this.url, saisie)
      .pipe(tap((aliment) => this._aliments.update((liste) => this.trier([...liste, aliment]))));
  }

  /** PUT /api/aliments/:id. The answer says how many meals the API recalculated. */
  modifier(id: string, saisie: AlimentSaisie): Observable<{ aliment: Aliment; platsRecalcules: number }> {
    return this.http
      .put<{ aliment: Aliment; platsRecalcules: number }>(`${this.url}/${id}`, saisie)
      .pipe(
        tap(({ aliment }) =>
          this._aliments.update((liste) => this.trier(liste.map((al) => (al.id === id ? aliment : al)))),
        ),
      );
  }

  /** Only through PlatService.supprimerAliment. The API refuses it while a recipe uses the food. */
  supprimer(id: string): Observable<void> {
    return this.http
      .delete<void>(`${this.url}/${id}`)
      .pipe(tap(() => this._aliments.update((liste) => liste.filter((al) => al.id !== id))));
  }

  private trier(aliments: Aliment[]): Aliment[] {
    return [...aliments].sort((x, y) => x.nom.localeCompare(y.nom, 'fr'));
  }

  // ------------------------------------------------------------------ Foods and nutrition

  alimentParId(id: string): Aliment | undefined {
    return this.index().get(id);
  }

  /**
   * Macros and micros of a list of ingredients: for each one, grams / 100 × the food's values,
   * then added up and rounded once at the end (rounding each line would add up errors).
   * Returns null while the foods are loading or if an ingredient refers to an unknown food.
   * The API runs the same calculation when it saves a meal (backend/app/services/nutrition.py);
   * this one only gives the admin form a live preview and the nutritionist's portions.
   */
  calculer(ingredients: Pick<Ingredient, 'alimentId' | 'grammes'>[]): Nutriments | null {
    const macros = Object.fromEntries(MACROS_CLES.map((k) => [k, 0])) as unknown as Macros;
    const micros = Object.fromEntries(MICROS_CLES.map((k) => [k, 0])) as unknown as Micros;
    for (const ing of ingredients) {
      const aliment = this.alimentParId(ing.alimentId);
      const grammes = Number(ing.grammes);
      if (!aliment || !Number.isFinite(grammes)) {
        return null;
      }
      for (const k of MACROS_CLES) macros[k] += (grammes * aliment.pour100g.macros[k]) / 100;
      for (const k of MICROS_CLES) micros[k] += (grammes * aliment.pour100g.micros[k]) / 100;
    }
    for (const k of MACROS_CLES) macros[k] = arrondir(k, macros[k]);
    for (const k of MICROS_CLES) micros[k] = arrondir(k, micros[k]);
    return { macros, micros };
  }

  // ------------------------------------------------------------------ Disliked families

  familleParId(id: string): FamilleAliment | undefined {
    return this.familles.find((fa) => fa.id === id);
  }

  /** The families grouped for display, in the order of CATEGORIES_ALIMENTS. */
  famillesParCategorie(): { id: CategorieAliment; label: string; aliments: FamilleAliment[] }[] {
    return CATEGORIES_ALIMENTS.map((c) => ({
      ...c,
      aliments: this.familles.filter((fa) => fa.categorie === c.id),
    }));
  }

  /**
   * Families of the list `ids` that the meal contains (empty = the person can eat it).
   * Exact: an ingredient is a food, and a food knows its families. No text matching any more.
   */
  famillesDans(plat: Plat, ids: string[]): FamilleAliment[] {
    if (!ids.length) {
      return [];
    }
    const presentes = new Set(plat.ingredients.flatMap((ing) => this.alimentParId(ing.alimentId)?.familles ?? []));
    return ids
      .filter((id) => presentes.has(id))
      .map((id) => this.familleParId(id))
      .filter((fa): fa is FamilleAliment => !!fa);
  }
}
