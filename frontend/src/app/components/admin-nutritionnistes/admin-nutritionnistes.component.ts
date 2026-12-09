import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, NgFor, NgIf } from '@angular/common';
import { RouterLink } from '@angular/router';
import { StatutCompte, STATUT_COMPTE_LABELS, Utilisateur } from '../../models/auth.model';
import { NutritionnisteService } from '../../services/nutritionniste.service';

type Filtre = StatutCompte | 'tous';

/** Page /admin/nutritionnistes: check each dietitian's professional number, then validate or refuse. */
@Component({
  selector: 'app-admin-nutritionnistes',
  imports: [NgFor, NgIf, DatePipe, RouterLink],
  templateUrl: './admin-nutritionnistes.component.html',
  styleUrl: './admin-nutritionnistes.component.scss',
})
export class AdminNutritionnistesComponent {
  private readonly service = inject(NutritionnisteService);

  readonly labels = STATUT_COMPTE_LABELS;
  readonly filtres: { valeur: Filtre; label: string }[] = [
    { valeur: 'en_attente', label: 'En attente' },
    { valeur: 'actif', label: 'Validées' },
    { valeur: 'refuse', label: 'Refusées' },
    { valeur: 'tous', label: 'Toutes' },
  ];
  readonly filtre = signal<Filtre>('en_attente');
  readonly chargement = signal(true);
  readonly erreur = signal<string | null>(null);
  readonly enAttente = this.service.enAttente;

  readonly comptes = computed(() => {
    const filtre = this.filtre();
    return this.service.comptes().filter((c) => filtre === 'tous' || c.statut === filtre);
  });

  constructor() {
    this.service.charger().subscribe({
      next: () => this.chargement.set(false),
      error: (e: Error) => {
        this.erreur.set(e.message);
        this.chargement.set(false);
      },
    });
  }

  valider(compte: Utilisateur): void {
    this.erreur.set(null);
    this.service.valider(compte.id).subscribe({ error: (e: Error) => this.erreur.set(e.message) });
  }

  refuser(compte: Utilisateur): void {
    const message =
      compte.statut === 'actif'
        ? `Retirer la validation de ${compte.prenom} ${compte.nom} ? Elle ne pourra plus se connecter et ses patients composeront de nouveau eux-mêmes leurs semaines.`
        : `Refuser le compte de ${compte.prenom} ${compte.nom} ?`;
    if (confirm(message)) {
      this.erreur.set(null);
      this.service.refuser(compte.id).subscribe({ error: (e: Error) => this.erreur.set(e.message) });
    }
  }

  trackById(_: number, compte: Utilisateur): number {
    return compte.id;
  }
}
