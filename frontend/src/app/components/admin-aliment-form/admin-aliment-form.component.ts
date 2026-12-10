import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Aliment, AlimentSaisie, CATEGORIES_ALIMENTS, CategorieAliment } from '../../models/aliment.model';
import { MACROS_CLES, MICROS_CLES, MICRO_LABELS, MICRO_UNITES, Macros, Micros } from '../../models/plat.model';
import { AlimentService } from '../../services/aliment.service';
import { AuthService } from '../../services/auth.service';
import { PlatService } from '../../services/plat.service';
import { nomUniqueValidator } from '../../validators/nom-unique.validator';
import { pour100gValidator } from '../../validators/pour-100g.validator';
import { AlimentsPickerComponent, GroupeAliments } from '../aliments-picker/aliments-picker.component';

type ChampNombre = FormControl<number | null>;

const MACROS: { cle: keyof Macros; label: string; unite: string; max: number }[] = [
  { cle: 'calories', label: 'Énergie', unite: 'kcal', max: 900 },
  { cle: 'proteines', label: 'Protéines', unite: 'g', max: 100 },
  { cle: 'glucides', label: 'Glucides', unite: 'g', max: 100 },
  { cle: 'sucres', label: 'dont sucres', unite: 'g', max: 100 },
  { cle: 'fibres', label: 'Fibres', unite: 'g', max: 100 },
  { cle: 'lipides', label: 'Lipides', unite: 'g', max: 100 },
  { cle: 'graissesSaturees', label: 'dont saturés', unite: 'g', max: 100 },
];
const MICROS = MICROS_CLES.map((cle) => ({ cle, label: MICRO_LABELS[cle], unite: MICRO_UNITES[cle] }));

/**
 * Pages …/aliments/nouveau and …/aliments/:id/modifier, in /admin and /nutritionniste.
 * Values are per 100 g, as weighed in recipes. Saving goes through PlatService.enregistrerAliment:
 * the API recalculates the meals that use the food, then the catalogue is read again.
 */
@Component({
  selector: 'app-admin-aliment-form',
  imports: [NgFor, NgIf, ReactiveFormsModule, RouterLink, AlimentsPickerComponent],
  templateUrl: './admin-aliment-form.component.html',
  styleUrl: './admin-aliment-form.component.scss',
})
export class AdminAlimentFormComponent {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly alimentService = inject(AlimentService);
  private readonly platService = inject(PlatService);
  private readonly auth = inject(AuthService);

  readonly categories = CATEGORIES_ALIMENTS;
  readonly champsMacros = MACROS;
  readonly champsMicros = MICROS;
  readonly groupesFamilles: GroupeAliments[] = this.alimentService.famillesParCategorie();
  readonly chargement = this.platService.chargement;

  /** null on …/nouveau, the food's id on …/:id/modifier. The id never changes (recipes point to it). */
  readonly id: string | null = this.route.snapshot.paramMap.get('id');
  readonly aliment = computed(() => (this.id === null ? undefined : this.alimentService.alimentParId(this.id)));

  /** '/admin' or '/nutritionniste' (route data): where the links and the redirect after saving go. */
  readonly base: string = this.route.snapshot.data['base'] ?? '/admin';
  readonly espaceAdmin = this.base === '/admin';
  /**
   * Editing something the user may not change (a dietitian on a URL typed by hand): the form is
   * not shown. The API would refuse the save anyway (403).
   */
  readonly interdit = computed(() => {
    const objet = this.aliment();
    return !!objet && !this.auth.peutGerer(objet);
  });
  /** Meals using the food: the admin sees what a change will recalculate. */
  readonly plats = computed(() => (this.id === null ? [] : this.platService.platsAvecAliment(this.id)));
  readonly erreurEnregistrement = signal<string | null>(null);
  /** True while the API is saving: the button is disabled so the food isn't sent twice. */
  readonly envoi = signal(false);

  readonly form = this.fb.group({
    nom: ['', [
      Validators.required,
      Validators.maxLength(60),
      nomUniqueValidator((nom) => this.alimentService.nomDisponible(nom, this.id)),
    ]],
    categorie: this.fb.control<CategorieAliment | ''>('', Validators.required),
    familles: this.fb.control<string[]>([]),
    macros: this.fb.group(
      Object.fromEntries(MACROS.map((m) => [m.cle, this.nombre(m.max)])) as Record<keyof Macros, ChampNombre>,
      { validators: pour100gValidator() },
    ),
    micros: this.fb.group(
      Object.fromEntries(MICROS.map((m) => [m.cle, this.nombre(50000)])) as Record<keyof Micros, ChampNombre>,
    ),
  });

  constructor() {
    // Edit page: fill the form once the food is available (the list may still be loading).
    let rempli = false;
    effect(() => {
      const aliment = this.aliment();
      if (aliment && !rempli) {
        rempli = true;
        untracked(() => this.remplir(aliment));
      }
    });
  }

  get c() {
    return this.form.controls;
  }

  invalide(controle: { invalid: boolean; touched: boolean }): boolean {
    return controle.invalid && controle.touched;
  }

  choisirFamilles(ids: string[]): void {
    this.c.familles.setValue(ids);
    this.c.familles.markAsDirty();
  }

  enregistrer(): void {
    this.erreurEnregistrement.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      setTimeout(() => document.querySelector<HTMLElement>('form input.ng-invalid, form select.ng-invalid')?.focus());
      return;
    }
    this.envoi.set(true);
    this.platService.enregistrerAliment(this.id, this.versSaisie()).subscribe({
      next: ({ aliment, platsRecalcules }) =>
        this.router.navigate([this.base + '/aliments'], {
          queryParams: { ok: this.id === null ? 'cree' : 'modifie', nom: aliment.nom, plats: platsRecalcules },
        }),
      error: (e: Error) => {
        this.erreurEnregistrement.set(e.message);
        this.envoi.set(false);
      },
    });
  }

  private remplir(al: Aliment): void {
    this.form.setValue({
      nom: al.nom,
      categorie: al.categorie,
      familles: [...al.familles],
      macros: { ...al.pour100g.macros },
      micros: { ...al.pour100g.micros },
    });
  }

  private versSaisie(): AlimentSaisie {
    const v = this.form.getRawValue();
    return {
      nom: v.nom,
      categorie: v.categorie as CategorieAliment,
      familles: v.familles,
      pour100g: {
        macros: Object.fromEntries(MACROS_CLES.map((k) => [k, Number(v.macros[k])])) as unknown as Macros,
        micros: Object.fromEntries(MICROS_CLES.map((k) => [k, Number(v.micros[k])])) as unknown as Micros,
      },
    };
  }

  private nombre(max: number): ChampNombre {
    return new FormControl<number | null>(null, [Validators.required, Validators.min(0), Validators.max(max)]);
  }
}
