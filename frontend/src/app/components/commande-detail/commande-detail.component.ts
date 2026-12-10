import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe, NgFor, NgIf } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { CRENEAUX, CRENEAU_LABELS } from '../../models/plat.model';
import { JOURS, STATUT_LABELS } from '../../models/commande.model';
import { CommandeService } from '../../services/commande.service';
import { AuthService } from '../../services/auth.service';
import { PlatService } from '../../services/plat.service';
import { PortionService } from '../../services/portion.service';
import { afficherLignes, totauxDuJour } from '../../services/plan-semaine.service';
import { PrixPipe } from '../../pipes/prix.pipe';
import { RegimeNomPipe } from '../../pipes/regime-nom.pipe';

/**
 * Page /commandes/:id: read-only view of one order, with change / cancel / delete actions.
 * A week composed by the patient's dietitian shows its portions and can't be changed here.
 */
@Component({
  selector: 'app-commande-detail',
  imports: [NgFor, NgIf, DatePipe, DecimalPipe, RouterLink, PrixPipe, RegimeNomPipe],
  templateUrl: './commande-detail.component.html',
  styleUrl: './commande-detail.component.scss',
})
export class CommandeDetailComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly commandeService = inject(CommandeService);
  private readonly platService = inject(PlatService);
  private readonly portionService = inject(PortionService);
  private readonly auth = inject(AuthService);
  readonly nutritionnisteNom = computed(() => this.auth.utilisateur()?.nutritionnisteNom ?? null);

  private readonly id = toSignal(this.route.paramMap.pipe(map((p) => Number(p.get('id')))), {
    initialValue: 0,
  });

  /** "creee" or "modifiee" right after the composer, to show a confirmation. */
  readonly ok = toSignal(this.route.queryParamMap.pipe(map((p) => p.get('ok'))), {
    initialValue: null,
  });

  readonly chargement = this.platService.chargement;
  /** Orders come from the API: say "not found" only once the list has arrived. */
  readonly commandesChargees = this.commandeService.charge;
  readonly erreur = signal<string | null>(null);
  readonly commande = computed(() => this.commandeService.parId(this.id()));
  readonly statutLabels = STATUT_LABELS;

  /** The week as days → slots → meals, keeping only days that have meals. */
  readonly jours = computed(() => {
    const commande = this.commande();
    if (!commande) {
      return [];
    }
    this.platService.plats(); // re-run once the catalogue is loaded
    const [a, m, j] = commande.semaineDu.split('-').map(Number);
    return JOURS.map((nom, index) => ({
      nom,
      date: new Date(a, m - 1, j + index),
      totaux: totauxDuJour(commande.lignes, index, this.platService, this.portionService),
      creneaux: CRENEAUX.map((creneau) => ({
        label: CRENEAU_LABELS[creneau],
        lignes: afficherLignes(
          commande.lignes.filter((l) => l.jour === index && l.creneau === creneau),
          this.platService,
        ),
      })).filter((c) => c.lignes.length),
    })).filter((jour) => jour.creneaux.length);
  });

  readonly modifiable = computed(() => {
    const commande = this.commande();
    return !!commande && this.commandeService.estModifiable(commande);
  });

  readonly nombrePlats = computed(
    () => this.commande()?.lignes.reduce((n, l) => n + l.quantite, 0) ?? 0,
  );

  annuler(): void {
    if (confirm('Annuler cette commande ? Elle ne sera pas livrée.')) {
      this.erreur.set(null);
      this.commandeService.annuler(this.id()).subscribe({ error: (e: Error) => this.erreur.set(e.message) });
    }
  }

  supprimer(): void {
    if (confirm('Supprimer définitivement cette commande annulée ?')) {
      this.erreur.set(null);
      this.commandeService.supprimer(this.id()).subscribe({
        next: () => this.router.navigate(['/espace']),
        error: (e: Error) => this.erreur.set(e.message),
      });
    }
  }
}
