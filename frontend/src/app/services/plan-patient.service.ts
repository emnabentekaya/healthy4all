import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { JOURS } from '../models/commande.model';
import { CRENEAU_MOMENT, ComposantAjustable, Creneau, Plat } from '../models/plat.model';
import { Objectifs } from '../models/patient.model';
import { Apports, LigneProgramme, Programme, StatutJour } from '../models/programme.model';
import { NutritionService } from './nutrition.service';
import { PatientService } from './patient.service';
import { PlatService } from './plat.service';
import { PortionService } from './portion.service';
import { ProgrammeService } from './programme.service';
import { JourSemaine, ResultatAjout, prochainLundi } from './plan-semaine.service';

export type Composant = 'proteine' | 'glucide';

/** A line joined with its meal and its nutrition for this patient's amounts. */
export interface LigneProgrammeAffichee {
  ligne: LigneProgramme;
  plat: Plat;
  apports: Apports;
}

const ZERO: Apports = { calories: 0, proteines: 0, glucides: 0, lipides: 0 };

const additionner = (a: Apports, b: Apports): Apports => ({
  calories: a.calories + b.calories,
  proteines: a.proteines + b.proteines,
  glucides: a.glucides + b.glucides,
  lipides: a.lipides + b.lipides,
});

/** Monday of the coming weeks, to choose which week a plan is for. */
export function lundisAVenir(nombre = 4, aujourdhui = new Date()): string[] {
  const premier = prochainLundi(aujourdhui);
  const [a, m, j] = premier.split('-').map(Number);
  return Array.from({ length: nombre }, (_, i) => {
    const d = new Date(a, m - 1, j + 7 * i);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
}

/**
 * The week the nutritionist is composing for one patient (new plan, or a copy of a saved one).
 * Every rule lives here, not in the page:
 *   - only meals that suit all the patient's diets, without their allergens or disliked foods;
 *   - the main protein / carb amounts stay between half and double the standard portion;
 *   - each day is compared with the patient's targets (±10 %);
 *   - one plan per patient and week.
 */
@Injectable({ providedIn: 'root' })
export class PlanPatientService {
  private readonly platService = inject(PlatService);
  private readonly patientService = inject(PatientService);
  private readonly programmeService = inject(ProgrammeService);
  private readonly portionService = inject(PortionService);
  private readonly nutrition = inject(NutritionService);

  private readonly _patientId = signal<number | null>(null);
  private readonly _programmeId = signal<number | null>(null);
  private readonly _semaineDu = signal<string>(prochainLundi());
  private readonly _lignes = signal<LigneProgramme[]>([]);

  readonly patientId = this._patientId.asReadonly();
  /** Id of the plan being changed, null for a new one. */
  readonly programmeId = this._programmeId.asReadonly();
  readonly semaineDu = this._semaineDu.asReadonly();
  readonly lignes = this._lignes.asReadonly();

  readonly patient = computed(() => {
    const id = this._patientId();
    return id === null ? undefined : this.patientService.parId(id);
  });

  readonly objectifs = computed<Objectifs | undefined>(() => this.patient()?.objectifs);

  readonly jours = computed<JourSemaine[]>(() => {
    const [a, m, j] = this._semaineDu().split('-').map(Number);
    return JOURS.map((nom, index) => ({ index, nom, date: new Date(a, m - 1, j + index) }));
  });

  /** Meals the nutritionist may add for this patient. */
  readonly candidats = computed(() => {
    const p = this.patient();
    return p ? this.platService.adaptesA(p.regimes, p.allergenes, p.alimentsExclus) : [];
  });

  /** Lines with their meal and nutrition, recomputed when the week or the catalogue changes. */
  readonly lignesAffichees = computed<LigneProgrammeAffichee[]>(() =>
    this._lignes().flatMap((ligne) => {
      const plat = this.platService.parId(ligne.platId);
      return plat ? [{ ligne, plat, apports: this.portionService.apports(plat, ligne.proteine, ligne.glucide) }] : [];
    }),
  );

  /** Totals of each day, Monday first. */
  readonly apportsParJour = computed<Apports[]>(() =>
    JOURS.map((_, jour) =>
      this.lignesAffichees()
        .filter((l) => l.ligne.jour === jour)
        .reduce((total, l) => additionner(total, l.apports), ZERO),
    ),
  );

  readonly statutsJours = computed<StatutJour[]>(() => {
    const objectifs = this.objectifs();
    return this.apportsParJour().map((apports, jour) => {
      const nombre = this._lignes().filter((l) => l.jour === jour).length;
      return objectifs ? this.nutrition.statutJour(apports, objectifs, nombre) : 'vide';
    });
  });

  readonly joursDansLaCible = computed(() => this.statutsJours().filter((s) => s === 'cible').length);

  /** Everything that blocks saving. Empty list = the plan can be saved. */
  readonly erreurs = computed(() => {
    const erreurs: string[] = [];
    const patient = this.patient();
    if (!patient) {
      return ['Patient introuvable.'];
    }
    if (!this._lignes().length) {
      erreurs.push('Ajoutez au moins un plat.');
    }
    if (!this.programmeService.semaineLibre(patient.id, this._semaineDu(), this._programmeId())) {
      erreurs.push('Ce patient a déjà un programme pour cette semaine : choisissez une autre semaine.');
    }
    for (const { plat } of this.lignesAffichees()) {
      const regimes = patient.regimes.filter((r) => !this.platService.estCompatible(plat, r));
      if (regimes.length) {
        erreurs.push(`« ${plat.nom} » ne convient pas à tous les régimes du patient.`);
      }
      const allergenes = this.platService.allergenesExclus(plat, patient.allergenes);
      if (allergenes.length) {
        erreurs.push(`« ${plat.nom} » contient un allergène du patient (${allergenes.join(', ')}).`);
      }
    }
    return [...new Set(erreurs)];
  });

  /**
   * Shown but not blocking: the nutritionist is the professional and may decide that a day
   * slightly off target is fine. Disliked foods are a taste preference, not a health risk.
   */
  readonly avertissements = computed(() => {
    const patient = this.patient();
    if (!patient) {
      return [];
    }
    const avertissements: string[] = [];
    const ecarts = this.statutsJours()
      .map((s, i) => (s === 'ecart' ? JOURS[i].toLowerCase() : null))
      .filter((j): j is string => j !== null);
    if (ecarts.length) {
      avertissements.push(`Hors des objectifs (±10 %) : ${ecarts.join(', ')}.`);
    }
    const vides = this.statutsJours().filter((s) => s === 'vide').length;
    if (vides && this._lignes().length) {
      avertissements.push(`${vides} jour${vides > 1 ? 's' : ''} sans repas.`);
    }
    for (const { plat } of this.lignesAffichees()) {
      const nonAimes = this.platService.alimentsNonAimes(plat, patient.alimentsExclus);
      if (nonAimes.length) {
        avertissements.push(`« ${plat.nom} » contient un aliment que le patient n'aime pas (${nonAimes.join(', ')}).`);
      }
    }
    return [...new Set(avertissements)];
  });

  readonly valide = computed(() => this.erreurs().length === 0);

  /** Opens a patient's plan (or a new week). Keeps the work in progress if it is the same one. */
  ouvrir(patientId: number, programme?: Programme): void {
    const programmeId = programme?.id ?? null;
    if (this._patientId() === patientId && this._programmeId() === programmeId) {
      return;
    }
    this._patientId.set(patientId);
    this._programmeId.set(programmeId);
    this._lignes.set(programme ? programme.lignes.map((l) => ({ ...l })) : []);
    this._semaineDu.set(programme?.semaineDu ?? this.premiereSemaineLibre(patientId));
  }

  /** Forgets the work in progress (after saving, or to start again). */
  fermer(): void {
    this._patientId.set(null);
    this._programmeId.set(null);
    this._lignes.set([]);
  }

  choisirSemaine(semaineDu: string): void {
    this._semaineDu.set(semaineDu);
  }

  /** Adds a meal with its standard amounts; the nutritionist then adjusts them. */
  ajouter(jour: number, creneau: Creneau, plat: Plat): ResultatAjout {
    if (!this.patient()) {
      return { ok: false, raison: 'Patient introuvable.' };
    }
    if (!this.candidats().includes(plat)) {
      return { ok: false, raison: 'Ce plat ne convient pas aux régimes, allergies ou goûts du patient.' };
    }
    if (!plat.creneaux.includes(creneau) || jour < 0 || jour > 6) {
      return { ok: false, raison: `Ce plat n'est pas proposé ${CRENEAU_MOMENT[creneau]}.` };
    }
    if (this.trouver(jour, creneau, plat.id)) {
      return { ok: false, raison: 'Ce plat est déjà prévu à ce repas : augmentez plutôt ses portions.' };
    }
    const ligne: LigneProgramme = {
      jour,
      creneau,
      platId: plat.id,
      proteine: this.portionService.composant(plat, 'proteine')?.grammes ?? null,
      glucide: this.portionService.composant(plat, 'glucide')?.grammes ?? null,
    };
    this._lignes.update((lignes) => [...lignes, ligne]);
    return { ok: true };
  }

  retirer(jour: number, creneau: Creneau, platId: number): void {
    this._lignes.update((lignes) => lignes.filter((l) => !this.meme(l, jour, creneau, platId)));
  }

  /** Sets the grams of the main protein or carb of one line, kept within half and double the standard. */
  changerPortion(jour: number, creneau: Creneau, platId: number, composant: Composant, grammes: number): void {
    const plat = this.platService.parId(platId);
    const reference = plat ? this.composantDe(plat, composant) : undefined;
    if (!reference) {
      return;
    }
    const valeur = this.portionService.borner(reference, grammes);
    this._lignes.update((lignes) =>
      lignes.map((l) => (this.meme(l, jour, creneau, platId) ? { ...l, [composant]: valeur } : l)),
    );
  }

  /**
   * Scales the main proteins and main carbs of the day so that its protein and carb totals meet
   * the targets. Two unknowns (one factor for the proteins, one for the carbs) and two equations
   * (protein total, carb total): a 2×2 linear system, because legumes bring both protein and carbs.
   * Amounts are then rounded to the step and kept within half and double the standard portion,
   * so the result is close to the target, not always exactly on it. Energy follows; fat isn't adjusted.
   */
  ajusterJour(jour: number): ResultatAjout {
    const objectifs = this.objectifs();
    if (!objectifs) {
      return { ok: false, raison: 'Patient introuvable.' };
    }
    const lignes = this.lignesAffichees().filter((l) => l.ligne.jour === jour);
    const total = this.apportsParJour()[jour];
    // Protein and carbs brought by the adjustable ingredients at their current amounts.
    let pp = 0, gp = 0, pg = 0, gg = 0;
    for (const { ligne, plat } of lignes) {
      const proteine = this.portionService.composant(plat, 'proteine');
      const glucide = this.portionService.composant(plat, 'glucide');
      if (proteine && ligne.proteine !== null) {
        pp += (ligne.proteine * proteine.pour100g.proteines) / 100;
        gp += (ligne.proteine * proteine.pour100g.glucides) / 100;
      }
      if (glucide && ligne.glucide !== null) {
        pg += (ligne.glucide * glucide.pour100g.proteines) / 100;
        gg += (ligne.glucide * glucide.pour100g.glucides) / 100;
      }
    }
    if (pp + pg + gp + gg === 0) {
      return { ok: false, raison: "Aucun plat de ce jour n'a de protéine ou de glucide ajustable." };
    }
    // pp·x + pg·y = missing protein ; gp·x + gg·y = missing carbs (x, y = change of each factor).
    const dp = objectifs.proteines - total.proteines;
    const dg = objectifs.glucides - total.glucides;
    const det = pp * gg - pg * gp;
    let x: number, y: number;
    if (Math.abs(det) > 1e-6) {
      x = (dp * gg - pg * dg) / det;
      y = (pp * dg - dp * gp) / det;
    } else {
      x = pp > 0 ? dp / pp : 0;
      y = gg > 0 ? dg / gg : 0;
    }
    this._lignes.update((toutes) =>
      toutes.map((l) => {
        const plat = l.jour === jour ? this.platService.parId(l.platId) : undefined;
        if (!plat) {
          return l;
        }
        const proteine = this.portionService.composant(plat, 'proteine');
        const glucide = this.portionService.composant(plat, 'glucide');
        return {
          ...l,
          proteine: proteine && l.proteine !== null ? this.portionService.borner(proteine, l.proteine * (1 + x)) : l.proteine,
          glucide: glucide && l.glucide !== null ? this.portionService.borner(glucide, l.glucide * (1 + y)) : l.glucide,
        };
      }),
    );
    return { ok: true };
  }

  /** Puts back the standard amounts of every meal of the day. */
  portionsStandard(jour: number): void {
    this._lignes.update((lignes) =>
      lignes.map((l) => {
        const plat = l.jour === jour ? this.platService.parId(l.platId) : undefined;
        return plat
          ? {
              ...l,
              proteine: this.portionService.composant(plat, 'proteine')?.grammes ?? null,
              glucide: this.portionService.composant(plat, 'glucide')?.grammes ?? null,
            }
          : l;
      }),
    );
  }

  /** Replaces the meals of the target days with a copy of the source day (amounts included). */
  copierJour(source: number, cibles: number[]): void {
    const modele = this._lignes().filter((l) => l.jour === source);
    const autres = this._lignes().filter((l) => !cibles.includes(l.jour) || l.jour === source);
    const copies = cibles
      .filter((jour) => jour !== source)
      .flatMap((jour) => modele.map((l) => ({ ...l, jour })));
    this._lignes.set([...autres, ...copies]);
  }

  /** Summary of a saved plan for the patient's page: number of meals and days on target. */
  bilan(programme: Programme): { plats: number; joursDansLaCible: number } {
    const patient = this.patientService.parId(programme.patientId);
    const parJour = JOURS.map((_, jour) =>
      programme.lignes
        .filter((l) => l.jour === jour)
        .reduce((total, l) => {
          const plat = this.platService.parId(l.platId);
          return plat ? additionner(total, this.portionService.apports(plat, l.proteine, l.glucide)) : total;
        }, ZERO),
    );
    const joursDansLaCible = patient
      ? parJour.filter((apports, jour) =>
          this.nutrition.statutJour(apports, patient.objectifs, programme.lignes.filter((l) => l.jour === jour).length) === 'cible',
        ).length
      : 0;
    return { plats: programme.lignes.length, joursDansLaCible };
  }

  /** Lines of one slot of one day. */
  lignesDe(jour: number, creneau: Creneau): LigneProgrammeAffichee[] {
    return this.lignesAffichees().filter((l) => l.ligne.jour === jour && l.ligne.creneau === creneau);
  }

  composantDe(plat: Plat, composant: Composant): ComposantAjustable | undefined {
    return this.portionService.composant(plat, composant);
  }

  /**
   * Saves the plan (new or changed) through the API, which orders it for the patient, then closes it.
   * If the API refuses (it checks the rules again), the week stays open so it can be fixed.
   */
  enregistrer(): Observable<Programme> {
    const patient = this.patient();
    if (!this.valide() || !patient) {
      throw new Error(this.erreurs()[0] ?? 'Patient introuvable.');
    }
    const id = this._programmeId();
    const requete =
      id === null
        ? this.programmeService.creer(patient.id, this._semaineDu(), this._lignes())
        : this.programmeService.modifier(patient.id, id, this._semaineDu(), this._lignes());
    return requete.pipe(tap(() => this.fermer()));
  }

  private premiereSemaineLibre(patientId: number): string {
    return lundisAVenir().find((s) => this.programmeService.semaineLibre(patientId, s)) ?? prochainLundi();
  }

  private trouver(jour: number, creneau: Creneau, platId: number): LigneProgramme | undefined {
    return this._lignes().find((l) => this.meme(l, jour, creneau, platId));
  }

  private meme(l: LigneProgramme, jour: number, creneau: Creneau, platId: number): boolean {
    return l.jour === jour && l.creneau === creneau && l.platId === platId;
  }
}
