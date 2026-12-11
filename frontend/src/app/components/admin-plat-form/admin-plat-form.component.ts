import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { DecimalPipe, NgFor, NgIf } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  CRENEAUX,
  CRENEAU_LABELS,
  IG_LABELS,
  IG_VALEURS,
  IndexGlycemique,
  Ingredient,
  MICRO_LABELS,
  MICRO_UNITES,
  Macros,
  Micros,
  Plat,
  PlatSaisie,
  ROLE_LABELS,
  RoleIngredient,
} from '../../models/plat.model';
import { AlimentService } from '../../services/aliment.service';
import { AuthService } from '../../services/auth.service';
import { ALLERGENES } from '../../models/profil.model';
import { PlatService } from '../../services/plat.service';
import { RegimeService } from '../../services/regime.service';
import { auMoinsUnValidator } from '../../validators/au-moins-un.validator';
import { nomUniqueValidator } from '../../validators/nom-unique.validator';
import { rolesUniquesValidator } from '../../validators/roles-uniques.validator';

type ChampNombre = FormControl<number | null>;
type LigneIngredient = FormGroup<{
  alimentId: FormControl<string>;
  nom: FormControl<string>;
  grammes: FormControl<number | null>;
  quantite: FormControl<string>;
  role: FormControl<RoleIngredient | ''>;
}>;

/** Field lists, so the template loops over them instead of repeating 15 values. */
const MACROS: { cle: keyof Macros; label: string; unite: string }[] = [
  { cle: 'calories', label: 'Énergie', unite: 'kcal' },
  { cle: 'proteines', label: 'Protéines', unite: 'g' },
  { cle: 'glucides', label: 'Glucides', unite: 'g' },
  { cle: 'sucres', label: 'dont sucres', unite: 'g' },
  { cle: 'fibres', label: 'Fibres', unite: 'g' },
  { cle: 'lipides', label: 'Lipides', unite: 'g' },
  { cle: 'graissesSaturees', label: 'dont saturés', unite: 'g' },
];
const MICROS = (Object.keys(MICRO_LABELS) as (keyof Micros)[]).map((cle) => ({
  cle,
  label: MICRO_LABELS[cle],
  unite: MICRO_UNITES[cle],
}));

export const PRIX_MIN = 0.5;
export const PRIX_MAX = 100;

/**
 * Pages …/plats/nouveau and …/plats/:id/modifier, in /admin and /nutritionniste: one reactive form for all.
 * The page builds the form and shows the errors; creating and saving is PlatService's job.
 */
@Component({
  selector: 'app-admin-plat-form',
  imports: [NgFor, NgIf, DecimalPipe, ReactiveFormsModule, RouterLink],
  templateUrl: './admin-plat-form.component.html',
  styleUrl: './admin-plat-form.component.scss',
})
export class AdminPlatFormComponent {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly platService = inject(PlatService);
  private readonly alimentService = inject(AlimentService);
  private readonly auth = inject(AuthService);

  readonly creneaux = CRENEAUX;
  readonly creneauLabels = CRENEAU_LABELS;
  readonly igValeurs = IG_VALEURS;
  readonly igLabels = IG_LABELS;
  readonly regimes = inject(RegimeService).getAll();
  readonly allergenes = ALLERGENES;
  readonly champsMacros = MACROS;
  readonly champsMicros = MICROS;
  readonly prixMin = PRIX_MIN;
  readonly prixMax = PRIX_MAX;
  readonly roleLabels = ROLE_LABELS;
  readonly roles = Object.keys(ROLE_LABELS) as RoleIngredient[];
  readonly groupesAliments = this.alimentService.alimentsParCategorie;
  readonly cuisines = this.platService.cuisines;
  readonly chargement = this.platService.chargement;

  /** null on /admin/plats/nouveau, the meal's id on …/:id/modifier. */
  readonly id: number | null = this.route.snapshot.paramMap.has('id')
    ? Number(this.route.snapshot.paramMap.get('id'))
    : null;
  readonly plat = computed(() => (this.id === null ? undefined : this.platService.parId(this.id)));

  /** '/admin' or '/nutritionniste' (route data): where the links and the redirect after saving go. */
  readonly base: string = this.route.snapshot.data['base'] ?? '/admin';
  readonly espaceAdmin = this.base === '/admin';
  /**
   * Editing something the user may not change (a dietitian on a URL typed by hand): the form is
   * not shown. The API would refuse the save anyway (403).
   */
  readonly interdit = computed(() => {
    const objet = this.plat();
    return !!objet && !this.auth.peutGerer(objet);
  });
  readonly erreurEnregistrement = signal<string | null>(null);
  /** True while the API is saving: the button is disabled so the meal isn't sent twice. */
  readonly envoi = signal(false);

  readonly form = this.fb.group({
    nom: ['', [
      Validators.required,
      Validators.maxLength(80),
      nomUniqueValidator((nom) => this.platService.nomDisponible(nom, this.id)),
    ]],
    cuisine: ['', [Validators.required, Validators.maxLength(40)]],
    description: ['', [Validators.required, Validators.minLength(20), Validators.maxLength(400)]],
    prix: this.nombre(null, PRIX_MIN, PRIX_MAX),
    poids: this.nombre(null, 20, 2000),
    indexGlycemique: this.fb.control<IndexGlycemique>('bas', Validators.required),
    creneaux: this.cases(CRENEAUX.length),
    regimes: this.cases(this.regimes.length),
    allergenes: this.fb.array(ALLERGENES.map(() => this.fb.control(false))),
    ingredients: this.fb.array<LigneIngredient>([this.ligneIngredient()], [
      Validators.required,
      rolesUniquesValidator(),
    ]),
    atouts: this.fb.array<FormControl<string>>([this.atout()], Validators.required),
  });

  /** The ingredient lines as a signal, so the nutrition preview follows every keystroke. */
  private readonly lignes = toSignal(this.c.ingredients.valueChanges, { initialValue: this.c.ingredients.getRawValue() });

  /**
   * Live preview of the meal's nutrition, calculated by AlimentService from the lines
   * (the same calculation PlatService runs when saving). null until every line has a food and grams.
   */
  readonly nutriments = computed(() => {
    this.alimentService.aliments(); // recompute once the foods are loaded
    return this.calculer(this.lignes() as Ingredient[]);
  });

  /** Sum of the ingredients' grams, as a hint for the portion weight. */
  readonly sommeGrammes = computed(() =>
    Math.round((this.lignes() ?? []).reduce((s, l) => s + (Number(l.grammes) || 0), 0)),
  );

  constructor() {
    // Edit page: fill the form once the meal is available (the catalogue may still be loading).
    let rempli = false;
    effect(() => {
      const plat = this.plat();
      if (plat && !rempli) {
        rempli = true;
        untracked(() => this.remplir(plat));
      }
    });
  }

  get c() {
    return this.form.controls;
  }

  ajouterIngredient(): void {
    this.c.ingredients.push(this.ligneIngredient());
  }

  /** When a food is picked, its name fills "Nom affiché" unless the admin already wrote their own. */
  choisirAliment(index: number, precedent: string): void {
    const ligne = this.c.ingredients.at(index);
    const ancienNom = this.alimentService.alimentParId(precedent)?.nom ?? '';
    const aliment = this.alimentService.alimentParId(ligne.controls.alimentId.value);
    if (aliment && (!ligne.controls.nom.value.trim() || ligne.controls.nom.value === ancienNom)) {
      ligne.controls.nom.setValue(aliment.nom);
    }
  }

  retirerIngredient(index: number): void {
    this.c.ingredients.removeAt(index);
  }

  ajouterAtout(): void {
    this.c.atouts.push(this.atout());
  }

  retirerAtout(index: number): void {
    this.c.atouts.removeAt(index);
  }

  /** Error shown under a field only once the admin left it (or tried to submit). */
  invalide(controle: { invalid: boolean; touched: boolean }): boolean {
    return controle.invalid && controle.touched;
  }

  enregistrer(): void {
    this.erreurEnregistrement.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      // Bring the admin to the first wrong field instead of leaving them guessing.
      setTimeout(() =>
        document
          .querySelector<HTMLElement>('form input.ng-invalid, form select.ng-invalid, form textarea.ng-invalid')
          ?.focus(),
      );
      return;
    }
    this.envoi.set(true);
    const saisie = this.versSaisie();
    const requete = this.id === null ? this.platService.creer(saisie) : this.platService.modifier(this.id, saisie);
    requete.subscribe({
      next: (plat) =>
        this.router.navigate([this.base + '/plats'], {
          queryParams: { ok: this.id === null ? 'cree' : 'modifie', nom: plat.nom },
        }),
      // The API's message (name taken, unknown food…), already in French thanks to erreurApiInterceptor.
      error: (e: Error) => {
        this.erreurEnregistrement.set(e.message);
        this.envoi.set(false);
      },
    });
  }

  // ------------------------------------------------------------------ Form <-> meal

  private remplir(plat: Plat): void {
    this.c.ingredients.clear();
    plat.ingredients.forEach((i) => this.c.ingredients.push(this.ligneIngredient(i)));
    this.c.atouts.clear();
    plat.atouts.forEach((a) => this.c.atouts.push(this.atout(a)));
    this.form.patchValue({
      nom: plat.nom,
      cuisine: plat.cuisine,
      description: plat.description,
      prix: plat.prix,
      poids: plat.poids,
      indexGlycemique: plat.indexGlycemique,
      creneaux: CRENEAUX.map((c) => plat.creneaux.includes(c)),
      regimes: this.regimes.map((r) => plat.regimes.includes(r.id)),
      allergenes: ALLERGENES.map((a) => plat.allergenes.includes(a)),
    });
  }

  /** Checkbox arrays (true/false per option) become lists of ids, as stored in the meal. */
  private versSaisie(): PlatSaisie {
    const v = this.form.getRawValue();
    return {
      nom: v.nom,
      cuisine: v.cuisine,
      description: v.description,
      prix: Number(v.prix),
      poids: Number(v.poids),
      indexGlycemique: v.indexGlycemique,
      creneaux: CRENEAUX.filter((_, i) => v.creneaux[i]),
      regimes: this.regimes.filter((_, i) => v.regimes[i]).map((r) => r.id),
      allergenes: ALLERGENES.filter((_, i) => v.allergenes[i]),
      ingredients: v.ingredients.map((l) => ({
        alimentId: l.alimentId,
        nom: l.nom,
        grammes: Number(l.grammes),
        quantite: l.quantite || undefined,
        role: l.role || undefined,
      })),
      atouts: v.atouts,
    };
  }

  private calculer(lignes: Pick<Ingredient, 'alimentId' | 'grammes'>[] | undefined) {
    const completes = (lignes ?? []).filter((l) => l.alimentId && l.grammes !== null && Number(l.grammes) > 0);
    return completes.length && completes.length === (lignes ?? []).length
      ? this.alimentService.calculer(completes)
      : null;
  }

  // ------------------------------------------------------------------ Control factories

  private nombre(valeur: number | null, min: number, max: number): ChampNombre {
    return new FormControl<number | null>(valeur, [Validators.required, Validators.min(min), Validators.max(max)]);
  }

  private cases(nombre: number): FormArray<FormControl<boolean>> {
    return this.fb.array(
      Array.from({ length: nombre }, () => this.fb.control(false)),
      auMoinsUnValidator(),
    );
  }

  private ligneIngredient(i?: Ingredient): LigneIngredient {
    return this.fb.group({
      alimentId: [i?.alimentId ?? '', Validators.required],
      nom: [i?.nom ?? '', [Validators.required, Validators.maxLength(80)]],
      grammes: new FormControl<number | null>(i?.grammes ?? null, [Validators.required, Validators.min(0.5), Validators.max(2000)]),
      quantite: [i?.quantite ?? '', Validators.maxLength(30)],
      role: this.fb.control<RoleIngredient | ''>(i?.role ?? ''),
    });
  }

  private atout(texte = ''): FormControl<string> {
    return this.fb.control(texte, [Validators.required, Validators.maxLength(120)]);
  }
}
