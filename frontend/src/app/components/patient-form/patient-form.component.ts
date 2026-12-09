import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { DecimalPipe, NgFor, NgIf } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  ACTIVITE_LABELS,
  NIVEAUX_ACTIVITE,
  NiveauActivite,
  Objectifs,
  Patient,
  PatientSaisie,
  SEXE_LABELS,
  Sexe,
} from '../../models/patient.model';
import { ALLERGENES } from '../../models/profil.model';
import { AlimentService } from '../../services/aliment.service';
import { CATEGORIE_IMC_LABELS, NutritionService } from '../../services/nutrition.service';
import { PatientService } from '../../services/patient.service';
import { RegimeService } from '../../services/regime.service';
import { auMoinsUnValidator } from '../../validators/au-moins-un.validator';
import { objectifsValidator } from '../../validators/objectifs.validator';
import { AlimentsPickerComponent, GroupeAliments } from '../aliments-picker/aliments-picker.component';

type ChampNombre = FormControl<number | null>;

/**
 * Pages /nutritionniste/patients/:id/prise-en-charge and /nutritionniste/patients/:id/modifier.
 * The dietitian types the patient's measurements, diets, allergies and dislikes, then sets the
 * daily targets: "Proposer" fills them from the measurements (NutritionService), and every number
 * stays editable. Taking in charge = sending this file for a patient who asked for follow-up.
 * The name is the patient's account: shown, not edited. Saving is PatientService's job.
 */
@Component({
  selector: 'app-patient-form',
  imports: [NgFor, NgIf, DecimalPipe, ReactiveFormsModule, RouterLink, AlimentsPickerComponent],
  templateUrl: './patient-form.component.html',
  styleUrl: './patient-form.component.scss',
})
export class PatientFormComponent {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly patientService = inject(PatientService);
  private readonly nutrition = inject(NutritionService);
  private readonly alimentService = inject(AlimentService);

  readonly regimes = inject(RegimeService).getAll();
  readonly allergenes = ALLERGENES;
  readonly sexes = Object.keys(SEXE_LABELS) as Sexe[];
  readonly sexeLabels = SEXE_LABELS;
  readonly niveaux = NIVEAUX_ACTIVITE;
  readonly activiteLabels = ACTIVITE_LABELS;
  readonly categorieLabels = CATEGORIE_IMC_LABELS;
  readonly groupesAliments: GroupeAliments[] = this.alimentService.famillesParCategorie();

  /** The patient's account id (both routes). */
  readonly id = Number(this.route.snapshot.paramMap.get('id'));
  /** true on …/prise-en-charge (a request), false on …/modifier (a patient already followed). */
  readonly priseEnCharge = this.route.snapshot.url.some((s) => s.path === 'prise-en-charge');
  readonly charge = this.patientService.charge;
  readonly erreurEnregistrement = signal<string | null>(null);
  readonly envoi = signal(false);

  /** The request or the patient, once the lists have arrived from the API. */
  private readonly personne = computed(() =>
    this.priseEnCharge ? this.patientService.demandeParId(this.id) : this.patientService.parId(this.id),
  );
  readonly nomComplet = computed(() => {
    const p = this.personne();
    return p ? `${p.prenom} ${p.nom}` : '';
  });

  readonly form = this.fb.group({
    sexe: this.fb.control<Sexe>('femme', Validators.required),
    age: this.nombre(null, 16, 110),
    taille: this.nombre(null, 120, 230),
    poids: this.nombre(null, 30, 300),
    activite: this.fb.control<NiveauActivite>('sedentaire', Validators.required),
    regimes: this.fb.array(this.regimes.map(() => this.fb.control(false)), auMoinsUnValidator()),
    notes: ['', Validators.maxLength(500)],
    allergenes: this.fb.array(ALLERGENES.map(() => this.fb.control(false))),
    alimentsExclus: this.fb.control<string[]>([]),
    objectifs: this.fb.group(
      {
        calories: this.nombre(null, 1000, 4500),
        proteines: this.nombre(null, 30, 300),
        glucides: this.nombre(null, 50, 600),
        lipides: this.nombre(null, 20, 250),
      },
      { validators: objectifsValidator() },
    ),
  });

  /** The form as a signal, so BMI and percentages update while typing. */
  private readonly valeur = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  readonly imc = computed(() => {
    const { poids, taille } = this.valeur();
    return poids && taille && this.c.poids.valid && this.c.taille.valid ? this.nutrition.imc(poids, taille) : null;
  });

  readonly categorieImc = computed(() => {
    const imc = this.imc();
    return imc === null ? null : this.nutrition.categorieImc(imc);
  });

  /** Share of the energy target brought by protein, carbs and fat. */
  readonly repartition = computed(() => {
    const o = this.valeur().objectifs;
    const kcal = o?.calories ?? 0;
    return {
      proteines: this.nutrition.pourcentageEnergie(o?.proteines ?? 0, 'proteines', kcal),
      glucides: this.nutrition.pourcentageEnergie(o?.glucides ?? 0, 'glucides', kcal),
      lipides: this.nutrition.pourcentageEnergie(o?.lipides ?? 0, 'lipides', kcal),
    };
  });

  readonly messageProposition = signal<string | null>(null);

  constructor() {
    // The lists come from the API: wait for them, then leave if this person isn't there
    // (another dietitian took the request, or not one of her patients), or fill in the file once.
    let rempli = false;
    effect(() => {
      if (!this.charge() || rempli) {
        return;
      }
      const p = this.personne();
      if (!p) {
        untracked(() => this.router.navigate(['/nutritionniste']));
        return;
      }
      rempli = true;
      if (!this.priseEnCharge) {
        untracked(() => this.remplir(p as Patient));
      }
    });
  }

  get c() {
    return this.form.controls;
  }

  get o() {
    return this.form.controls.objectifs.controls;
  }

  invalide(controle: { invalid: boolean; touched: boolean }): boolean {
    return controle.invalid && controle.touched;
  }

  choisirAliments(ids: string[]): void {
    this.c.alimentsExclus.setValue(ids);
    this.c.alimentsExclus.markAsDirty();
  }

  /** Fills the targets from the measurements; needs sex, age, height, weight and diets. */
  proposer(): void {
    const requis = [this.c.age, this.c.taille, this.c.poids, this.c.regimes];
    if (requis.some((ctrl) => ctrl.invalid)) {
      requis.forEach((ctrl) => ctrl.markAsTouched());
      this.messageProposition.set("Renseignez d'abord l'âge, la taille, le poids et au moins un régime.");
      return;
    }
    const v = this.form.getRawValue();
    const objectifs = this.nutrition.proposerObjectifs({
      sexe: v.sexe,
      age: Number(v.age),
      taille: Number(v.taille),
      poids: Number(v.poids),
      activite: v.activite,
      regimes: this.regimesChoisis(),
    });
    this.c.objectifs.setValue(objectifs);
    this.c.objectifs.markAsTouched();
    this.messageProposition.set('Proposition calculée : ajustez-la selon votre bilan.');
  }

  enregistrer(): void {
    this.erreurEnregistrement.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      setTimeout(() =>
        document
          .querySelector<HTMLElement>('form input.ng-invalid, form select.ng-invalid, form textarea.ng-invalid')
          ?.focus(),
      );
      return;
    }
    const saisie = this.versSaisie();
    const requete = this.priseEnCharge
      ? this.patientService.prendreEnCharge(this.id, saisie)
      : this.patientService.modifier(this.id, saisie);
    this.envoi.set(true);
    requete.subscribe({
      next: (patient) =>
        this.router.navigate(['/nutritionniste/patients', patient.id], {
          queryParams: { ok: this.priseEnCharge ? 'cree' : 'modifie' },
        }),
      error: (e: Error) => {
        this.erreurEnregistrement.set(e.message);
        this.envoi.set(false);
      },
    });
  }

  private regimesChoisis(): string[] {
    const cases = this.c.regimes.getRawValue();
    return this.regimes.filter((_, i) => cases[i]).map((r) => r.id);
  }

  private remplir(p: Patient): void {
    this.form.setValue({
      sexe: p.sexe,
      age: p.age,
      taille: p.taille,
      poids: p.poids,
      activite: p.activite,
      regimes: this.regimes.map((r) => p.regimes.includes(r.id)),
      notes: p.notes,
      allergenes: ALLERGENES.map((a) => p.allergenes.includes(a)),
      alimentsExclus: [...p.alimentsExclus],
      objectifs: { ...p.objectifs },
    });
  }

  private versSaisie(): PatientSaisie {
    const v = this.form.getRawValue();
    return {
      sexe: v.sexe,
      age: Number(v.age),
      taille: Number(v.taille),
      poids: Number(v.poids),
      activite: v.activite,
      regimes: this.regimesChoisis(),
      notes: v.notes,
      allergenes: ALLERGENES.filter((_, i) => v.allergenes[i]),
      alimentsExclus: v.alimentsExclus,
      objectifs: v.objectifs as Objectifs,
    };
  }

  private nombre(valeur: number | null, min: number, max: number): ChampNombre {
    return new FormControl<number | null>(valeur, [Validators.required, Validators.min(min), Validators.max(max)]);
  }
}
