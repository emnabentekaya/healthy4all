import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe, NgFor, NgIf } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Aliment, CATEGORIES_ALIMENTS, CategorieAliment } from '../../models/aliment.model';
import { AlimentService, normaliser } from '../../services/aliment.service';
import { AuthService } from '../../services/auth.service';
import { PlatService } from '../../services/plat.service';

/**
 * Pages /admin/aliments and /nutritionniste/aliments: the foods meals are made of, with their values
 * per 100 g. Search on the name, filter by category, and how many meals use each food (a used food
 * can't be deleted). A dietitian adds foods for her recipes and may change or delete only hers.
 */
@Component({
  selector: 'app-admin-aliments',
  imports: [NgFor, NgIf, DecimalPipe, RouterLink],
  templateUrl: './admin-aliments.component.html',
  styleUrl: './admin-aliments.component.scss',
})
export class AdminAlimentsComponent {
  private readonly alimentService = inject(AlimentService);
  private readonly platService = inject(PlatService);
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);

  /** '/admin' or '/nutritionniste': where the links of this page go. */
  readonly base: string = this.route.snapshot.data['base'] ?? '/admin';
  readonly espaceAdmin = this.base === '/admin';

  readonly categories = CATEGORIES_ALIMENTS;
  readonly categorieLabels = Object.fromEntries(CATEGORIES_ALIMENTS.map((c) => [c.id, c.label])) as Record<CategorieAliment, string>;
  readonly chargement = this.platService.chargement;
  readonly total = computed(() => this.alimentService.aliments().length);

  readonly recherche = signal('');
  readonly categorie = signal<CategorieAliment | ''>('');
  readonly message = signal<{ texte: string; type: 'ok' | 'warn' } | null>(null);

  /** Set by the form page after a save: ?ok=cree|modifie&nom=…&plats=N */
  readonly confirmation = (() => {
    const p = this.route.snapshot.queryParamMap;
    const nom = p.get('nom');
    const plats = Number(p.get('plats') ?? 0);
    if (!nom) return null;
    if (p.get('ok') === 'cree') return `« ${nom} » a été ajouté : vous pouvez l'utiliser dans les recettes.`;
    return `« ${nom} » a été modifié${plats ? ` et ${plats} plat${plats > 1 ? 's ont été recalculés' : ' a été recalculé'}` : ''}.`;
  })();

  /** Number of meals using each food, computed once per catalogue change. */
  private readonly utilisations = computed(() => {
    const compte = new Map<string, number>();
    for (const plat of this.platService.plats()) {
      for (const id of new Set(plat.ingredients.map((i) => i.alimentId))) {
        compte.set(id, (compte.get(id) ?? 0) + 1);
      }
    }
    return compte;
  });

  readonly aliments = computed(() => {
    const terme = normaliser(this.recherche());
    const categorie = this.categorie();
    return this.alimentService
      .aliments()
      .filter((al) => (!categorie || al.categorie === categorie) && normaliser(al.nom).includes(terme));
  });

  chercher(evenement: Event): void {
    this.recherche.set((evenement.target as HTMLInputElement).value);
  }

  filtrer(evenement: Event): void {
    this.categorie.set((evenement.target as HTMLSelectElement).value as CategorieAliment | '');
  }

  peutGerer(al: Aliment): boolean {
    return this.auth.peutGerer(al);
  }

  nombrePlats(al: Aliment): number {
    return this.utilisations().get(al.id) ?? 0;
  }

  supprimer(al: Aliment): void {
    this.message.set(null);
    // A food used in a recipe is sent without asking: the API refuses it (409) and names the meals.
    if (!this.nombrePlats(al) && !confirm(`Supprimer « ${al.nom} » ? Cette action est définitive.`)) {
      return;
    }
    this.platService.supprimerAliment(al.id).subscribe({
      next: () => this.message.set({ type: 'ok', texte: `« ${al.nom} » a été supprimé.` }),
      error: (e: Error) => this.message.set({ type: 'warn', texte: `« ${al.nom} » : ${e.message}` }),
    });
  }

  trackById(_: number, al: Aliment): string {
    return al.id;
  }
}
