import { Component, computed, inject, signal } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { CRENEAU_LABELS, Plat } from '../../models/plat.model';
import { PlatService } from '../../services/plat.service';
import { PrixPipe } from '../../pipes/prix.pipe';
import { RegimeNomPipe } from '../../pipes/regime-nom.pipe';

/**
 * Page /admin/plats: the whole catalogue for the admin, with search, and the links to add,
 * change or delete a meal. Not protected yet: the adminGuard comes with login (plan task 5.3).
 */
@Component({
  selector: 'app-admin-plats',
  imports: [NgFor, NgIf, RouterLink, PrixPipe, RegimeNomPipe],
  templateUrl: './admin-plats.component.html',
  styleUrl: './admin-plats.component.scss',
})
export class AdminPlatsComponent {
  private readonly platService = inject(PlatService);
  private readonly route = inject(ActivatedRoute);

  readonly chargement = this.platService.chargement;
  readonly erreur = this.platService.erreur;
  readonly creneauLabels = CRENEAU_LABELS;

  readonly recherche = signal('');
  /** Message after a delete or a refused delete. */
  readonly message = signal<{ texte: string; type: 'ok' | 'warn' } | null>(null);

  /** Set by the form page after a save: ?ok=cree|modifie&nom=… */
  private readonly retour = toSignal(
    this.route.queryParamMap.pipe(map((p) => ({ ok: p.get('ok'), nom: p.get('nom') }))),
    { initialValue: { ok: null, nom: null } },
  );

  readonly confirmation = computed(() => {
    const { ok, nom } = this.retour();
    if (!nom || (ok !== 'cree' && ok !== 'modifie')) {
      return null;
    }
    return ok === 'cree' ? `« ${nom} » a été ajouté au catalogue.` : `« ${nom} » a été modifié.`;
  });

  /** Sorted by name, filtered on name, cuisine or diet as the admin types. */
  readonly plats = computed(() => {
    const terme = this.recherche().trim().toLowerCase();
    return [...this.platService.plats()]
      .filter(
        (p) =>
          !terme ||
          p.nom.toLowerCase().includes(terme) ||
          p.cuisine.toLowerCase().includes(terme) ||
          p.regimes.some((r) => r.includes(terme)),
      )
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  });

  readonly total = computed(() => this.platService.plats().length);

  chercher(evenement: Event): void {
    this.recherche.set((evenement.target as HTMLInputElement).value);
  }

  supprimer(plat: Plat): void {
    this.message.set(null);
    if (!this.platService.peutSupprimer(plat.id)) {
      this.message.set({
        type: 'warn',
        texte: `« ${plat.nom} » fait partie d'une commande à livrer : il ne peut pas être supprimé.`,
      });
      return;
    }
    if (!confirm(`Supprimer « ${plat.nom} » du catalogue ? Cette action est définitive.`)) {
      return;
    }
    this.platService.supprimer(plat.id).subscribe({
      next: () => this.message.set({ type: 'ok', texte: `« ${plat.nom} » a été supprimé.` }),
      error: (e: Error) => this.message.set({ type: 'warn', texte: e.message }),
    });
  }

  trackById(_: number, plat: Plat): number {
    return plat.id;
  }
}
