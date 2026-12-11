import { Component, computed, inject, signal } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { CRENEAU_LABELS, Plat } from '../../models/plat.model';
import { AuthService } from '../../services/auth.service';
import { PlatService } from '../../services/plat.service';
import { PrixPipe } from '../../pipes/prix.pipe';
import { RegimeNomPipe } from '../../pipes/regime-nom.pipe';

/**
 * Pages /admin/plats and /nutritionniste/plats: the whole catalogue, with search, and the links to
 * add, change or delete a meal. The same page serves both spaces: `data.base` of the route says
 * which one (links, title). A dietitian sees every meal but may change or delete only her own.
 */
@Component({
  selector: 'app-admin-plats',
  imports: [NgFor, NgIf, RouterLink, PrixPipe, RegimeNomPipe],
  templateUrl: './admin-plats.component.html',
  styleUrl: './admin-plats.component.scss',
})
export class AdminPlatsComponent {
  private readonly platService = inject(PlatService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);

  /** '/admin' or '/nutritionniste': where the links of this page go. */
  readonly base: string = this.route.snapshot.data['base'] ?? '/admin';
  readonly espaceAdmin = this.base === '/admin';

  readonly chargement = this.platService.chargement;
  readonly erreur = this.platService.erreur;
  readonly creneauLabels = CRENEAU_LABELS;

  readonly recherche = signal('');
  /** Dietitian space: every meal, or only the ones she created. */
  readonly seulementLesMiens = signal(false);
  readonly nombreMiens = computed(() => {
    const moi = this.auth.utilisateur()?.id;
    return this.platService.plats().filter((p) => p.auteur?.id === moi).length;
  });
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
    const moi = this.auth.utilisateur()?.id;
    const miens = this.seulementLesMiens();
    return [...this.platService.plats()]
      .filter((p) => !miens || p.auteur?.id === moi)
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

  peutGerer(plat: Plat): boolean {
    return this.auth.peutGerer(plat);
  }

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
