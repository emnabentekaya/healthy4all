import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Commande, JOURS, LigneAffichee, LigneCommande } from '../models/commande.model';
import { CRENEAU_LABELS, CRENEAU_MOMENT, Creneau, Plat } from '../models/plat.model';
import { Observable, tap } from 'rxjs';
import { AuthService } from './auth.service';
import { CommandeService } from './commande.service';
import { PlatService } from './plat.service';
import { PortionService } from './portion.service';
import { ProfilService } from './profil.service';
import { RegimeService } from './regime.service';
import { StockageService } from './stockage.service';

export interface JourSemaine {
  index: number;
  nom: string;
  date: Date;
}

/** Answer of ajouter(): either it worked, or why not (shown to the client as is). */
export type ResultatAjout = { ok: true } | { ok: false; raison: string };

interface Brouillon {
  lignes: LigneCommande[];
  commandeId: number | null;
  semaineDu: string;
}

/** Prices are added in millimes (integers) to avoid float errors like 0.1 + 0.2 = 0.30000000000000004. */
const enMillimes = (dinars: number): number => Math.round(dinars * 1000);
const enDinars = (millimes: number): number => millimes / 1000;

/** Monday of next week, as YYYY-MM-DD in local time (orders are prepared a week ahead). */
export function prochainLundi(aujourdhui = new Date()): string {
  const date = new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), aujourdhui.getDate());
  const joursJusquaLundi = ((8 - date.getDay()) % 7) || 7;
  date.setDate(date.getDate() + joursJusquaLundi);
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const jj = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${mm}-${jj}`;
}

/**
 * The week being composed (new order, or a copy of an existing order being changed).
 * All the business rules of composition live here, not in the components:
 * budget never exceeded, only meals of the client's diet, none of their excluded allergens.
 */
@Injectable({ providedIn: 'root' })
export class PlanSemaineService {
  private readonly platService = inject(PlatService);
  private readonly profilService = inject(ProfilService);
  private readonly regimeService = inject(RegimeService);
  private readonly commandeService = inject(CommandeService);
  private readonly auth = inject(AuthService);
  private readonly stockage = inject(StockageService);

  private readonly _lignes = signal<LigneCommande[]>([]);
  private readonly _commandeId = signal<number | null>(null);
  private readonly _semaineDu = signal<string>(prochainLundi());

  readonly lignes = this._lignes.asReadonly();
  /** Id of the order being changed, null for a new order. */
  readonly commandeId = this._commandeId.asReadonly();
  readonly semaineDu = this._semaineDu.asReadonly();

  /** The 7 days of the week being composed, with their date (Monday first). */
  readonly jours = computed<JourSemaine[]>(() => {
    const [a, m, j] = this._semaineDu().split('-').map(Number);
    return JOURS.map((nom, index) => ({ index, nom, date: new Date(a, m - 1, j + index) }));
  });

  /** Where "Ma semaine" links go: the composer, or the order being changed. */
  readonly lienSemaine = computed(() => {
    const id = this._commandeId();
    return id === null ? ['/composer'] : ['/commandes', String(id), 'modifier'];
  });

  constructor() {
    this.restaurerBrouillon();
    // The week in progress survives a reload, since the client now moves between pages while composing.
    effect(() =>
      this.stockage.ecrire<Brouillon>('brouillon', {
        lignes: this._lignes(),
        commandeId: this._commandeId(),
        semaineDu: this._semaineDu(),
      }),
    );
  }

  readonly budget = computed(() => this.profilService.budget() ?? 0);

  readonly total = computed(() =>
    enDinars(
      this._lignes().reduce((somme, l) => somme + enMillimes(l.prixUnitaire) * l.quantite, 0),
    ),
  );

  readonly restant = computed(() => enDinars(enMillimes(this.budget()) - enMillimes(this.total())));

  readonly nombrePlats = computed(() => this._lignes().reduce((n, l) => n + l.quantite, 0));

  /** Meals the client may add: right diet, no excluded allergen, no food they don't like. */
  readonly platsAdaptes = computed(() => {
    const regime = this.regimeService.selected();
    return regime
      ? this.platService.adaptes(regime.id, this.profilService.allergenes(), this.profilService.alimentsExclus())
      : [];
  });

  /** Everything that blocks the order. Empty list = the order can be placed. */
  readonly erreurs = computed(() => {
    const erreurs: string[] = [];
    const regime = this.regimeService.selected();
    const exclus = this.profilService.allergenes();

    if (!this._lignes().length) {
      erreurs.push('Ajoutez au moins un plat à votre semaine.');
    }
    if (this.restant() < 0) {
      erreurs.push(`Budget dépassé de ${this.formaterPrix(-this.restant())}.`);
    }
    for (const ligne of this._lignes()) {
      const plat = this.platService.parId(ligne.platId);
      if (!plat) {
        continue; // catalogue still loading
      }
      if (regime && !this.platService.estCompatible(plat, regime.id)) {
        erreurs.push(`« ${plat.nom} » n'est pas adapté au régime ${regime.name}.`);
      }
      const allergenes = this.platService.allergenesExclus(plat, exclus);
      if (allergenes.length) {
        erreurs.push(`« ${plat.nom} » contient un allergène exclu (${allergenes.join(', ')}).`);
      }
    }
    return [...new Set(erreurs)];
  });

  readonly valide = computed(() => this.erreurs().length === 0);

  /** Start a blank week. */
  nouvelle(): void {
    this._lignes.set([]);
    this._commandeId.set(null);
    this._semaineDu.set(prochainLundi());
  }

  /** Copy an existing order into the composer, to change it. */
  charger(commande: Commande): void {
    this._lignes.set(commande.lignes.map((ligne) => ({ ...ligne })));
    this._commandeId.set(commande.id);
    this._semaineDu.set(commande.semaineDu);
  }

  /** True if one more portion of this meal still fits in the budget. */
  peutAjouter(plat: Plat): boolean {
    return enMillimes(plat.prix) <= enMillimes(this.restant());
  }

  /**
   * Adds one portion. Same meal, same day and slot → quantity + 1 (e.g. two lunches).
   * Called from the composer, the catalogue and the meal page, so every rule is checked here.
   */
  ajouter(jour: number, creneau: Creneau, plat: Plat): ResultatAjout {
    if (this.auth.estSuivi()) {
      return { ok: false, raison: 'Votre diététicienne compose vos semaines : vous ne pouvez pas en composer vous-même.' };
    }
    if (!this.profilService.complet()) {
      return { ok: false, raison: 'Choisissez votre régime et votre budget dans Mon espace.' };
    }
    if (!this.platsAdaptes().includes(plat)) {
      return { ok: false, raison: 'Ce plat ne convient pas à votre régime, à vos allergènes ou à vos goûts.' };
    }
    if (!plat.creneaux.includes(creneau) || jour < 0 || jour > 6) {
      return { ok: false, raison: `Ce plat n'est pas proposé ${CRENEAU_MOMENT[creneau]}.` };
    }
    if (!this.peutAjouter(plat)) {
      return { ok: false, raison: `Budget insuffisant : il reste ${this.formaterPrix(this.restant())}.` };
    }
    const existe = this.trouver(jour, creneau, plat.id);
    this._lignes.update((lignes) =>
      existe
        ? lignes.map((l) => (l === existe ? { ...l, quantite: l.quantite + 1 } : l))
        : [...lignes, { jour, creneau, platId: plat.id, prixUnitaire: plat.prix, quantite: 1 }],
    );
    return { ok: true };
  }

  /** Confirmation text after an add, e.g. « Lablabi léger » ajouté au mardi 8 (dîner). */
  libelleAjout(plat: Plat, jour: number, creneau: Creneau): string {
    const j = this.jours()[jour];
    return `« ${plat.nom} » ajouté au ${j.nom.toLowerCase()} ${j.date.getDate()} (${CRENEAU_LABELS[creneau].toLowerCase()}).`;
  }

  /** Removes one portion; the line disappears at zero. */
  retirer(jour: number, creneau: Creneau, platId: number): void {
    const existe = this.trouver(jour, creneau, platId);
    if (!existe) {
      return;
    }
    this._lignes.update((lignes) =>
      existe.quantite > 1
        ? lignes.map((l) => (l === existe ? { ...l, quantite: l.quantite - 1 } : l))
        : lignes.filter((l) => l !== existe),
    );
  }

  /** Lines of one slot of one day, joined with their meals. */
  lignesDe(jour: number, creneau: Creneau): LigneAffichee[] {
    return afficherLignes(
      this._lignes().filter((l) => l.jour === jour && l.creneau === creneau),
      this.platService,
    );
  }

  /** Price and nutrition of one day, so diabetics can see their carbs per day. */
  totauxJour(jour: number): { prix: number; calories: number; proteines: number; glucides: number; lipides: number; plats: number } {
    return totauxDuJour(this._lignes(), jour, this.platService);
  }

  /**
   * Places the order (or saves the changes) through the API, then resets the composer.
   * The API checks the same rules again; if it refuses, the week stays as it is so the client can fix it.
   */
  enregistrer(): Observable<Commande> {
    const regime = this.regimeService.selected();
    if (!this.valide() || !regime) {
      throw new Error(this.erreurs()[0] ?? 'Choisissez un régime.');
    }
    const donnees = {
      regimeId: regime.id,
      budget: this.budget(),
      allergenesExclus: this.profilService.allergenes(),
      lignes: this._lignes(),
    };
    const id = this._commandeId();
    const requete = id === null ? this.commandeService.creer(donnees) : this.commandeService.modifier(id, donnees);
    return requete.pipe(tap(() => this.nouvelle()));
  }

  /**
   * Reload the saved week. Orders now come from the API, after start-up: a copy of an order is
   * restored as is, and the composer checks the order can still change once the list has arrived.
   */
  private restaurerBrouillon(): void {
    const brouillon = this.stockage.lire<Brouillon | null>('brouillon', null);
    if (!brouillon) {
      return;
    }
    this._commandeId.set(brouillon.commandeId);
    // A new week always targets next Monday.
    this._semaineDu.set(brouillon.commandeId === null ? prochainLundi() : brouillon.semaineDu);
    this._lignes.set(brouillon.lignes);
  }

  private trouver(jour: number, creneau: Creneau, platId: number): LigneCommande | undefined {
    return this._lignes().find((l) => l.jour === jour && l.creneau === creneau && l.platId === platId);
  }

  private formaterPrix(valeur: number): string {
    return `${valeur.toFixed(3).replace('.', ',')} DT`;
  }
}

/** Shared with the order detail page. */
export function afficherLignes(lignes: LigneCommande[], platService: PlatService): LigneAffichee[] {
  return lignes.flatMap((ligne) => {
    const plat = platService.parId(ligne.platId);
    return plat
      ? [{ plat, quantite: ligne.quantite, prixUnitaire: ligne.prixUnitaire, proteine: ligne.proteine, glucide: ligne.glucide }]
      : [];
  });
}

/**
 * Price and nutrition of one day. For a dietitian's week, pass the PortionService: each meal's
 * kcal and carbs are then those of the patient's portions, not of the standard recipe.
 */
export function totauxDuJour(
  lignes: LigneCommande[],
  jour: number,
  platService: PlatService,
  portionService?: PortionService,
) {
  return lignes
    .filter((l) => l.jour === jour)
    .reduce(
      (t, l) => {
        const plat = platService.parId(l.platId);
        const apports =
          plat && portionService && (l.proteine != null || l.glucide != null)
            ? portionService.apports(plat, l.proteine ?? null, l.glucide ?? null)
            : plat?.macros;
        return {
          prix: enDinars(enMillimes(t.prix) + enMillimes(l.prixUnitaire) * l.quantite),
          calories: t.calories + (apports?.calories ?? 0) * l.quantite,
          proteines: t.proteines + (apports?.proteines ?? 0) * l.quantite,
          glucides: t.glucides + (apports?.glucides ?? 0) * l.quantite,
          lipides: t.lipides + (apports?.lipides ?? 0) * l.quantite,
          plats: t.plats + l.quantite,
        };
      },
      { prix: 0, calories: 0, proteines: 0, glucides: 0, lipides: 0, plats: 0 },
    );
}
