import { Component, EventEmitter, Input, Output } from '@angular/core';
import { DecimalPipe, NgFor, NgIf } from '@angular/common';
import { RouterLink } from '@angular/router';
import { LigneAffichee } from '../../models/commande.model';
import { Creneau, Plat } from '../../models/plat.model';
import { PrixPipe } from '../../pipes/prix.pipe';

/**
 * One slot of one day in the composer (e.g. Tuesday lunch): the chosen meals with − / + buttons,
 * and a list of meals to add. It never changes the week itself: it emits `ajouter` / `retirer`
 * and the composer page asks PlanSemaineService, which applies the budget rule.
 */
@Component({
  selector: 'app-creneau-repas',
  imports: [NgFor, NgIf, DecimalPipe, RouterLink, PrixPipe],
  templateUrl: './creneau-repas.component.html',
  styleUrl: './creneau-repas.component.scss',
})
export class CreneauRepasComponent {
  @Input({ required: true }) titre = '';
  /** Day and slot of this block: passed to the meal page so it can come back here. */
  @Input({ required: true }) jour = 0;
  @Input({ required: true }) creneau: Creneau = 'dejeuner';
  @Input() lignes: LigneAffichee[] = [];
  @Input() candidats: Plat[] = [];
  /** Remaining budget, to disable meals that no longer fit. */
  @Input() restant = 0;

  @Output() ajouter = new EventEmitter<Plat>();
  @Output() retirer = new EventEmitter<Plat>();

  /** Local UI state only (is the list of meals open?), so it stays in the component. */
  ouvert = false;

  /** Query params of the meal links: the meal page shows "Retour à ma semaine" and pre-selects this day. */
  get contexte(): Record<string, string | number> {
    return { depuis: 'composer', jour: this.jour, creneau: this.creneau };
  }

  get nombre(): number {
    return this.lignes.reduce((n, l) => n + l.quantite, 0);
  }

  rentre(plat: Plat): boolean {
    return Math.round(plat.prix * 1000) <= Math.round(this.restant * 1000);
  }

  trackById(_: number, plat: Plat): number {
    return plat.id;
  }

  trackByLigne(_: number, ligne: LigneAffichee): number {
    return ligne.plat.id;
  }
}
