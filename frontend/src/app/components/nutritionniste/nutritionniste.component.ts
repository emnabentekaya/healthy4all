import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe, NgFor, NgIf } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DemandeSuivi, Patient } from '../../models/patient.model';
import { normaliser } from '../../services/aliment.service';
import { NutritionService } from '../../services/nutrition.service';
import { PatientService } from '../../services/patient.service';
import { AuthService } from '../../services/auth.service';
import { RegimeService } from '../../services/regime.service';
import { RegimeNomPipe } from '../../pipes/regime-nom.pipe';

/**
 * Page /nutritionniste: the follow-up requests (patients who asked for a dietitian and that nobody
 * has taken yet) and the dietitian's own patients, with a search on name and diet.
 */
@Component({
  selector: 'app-nutritionniste',
  imports: [NgFor, NgIf, DatePipe, DecimalPipe, RouterLink, RegimeNomPipe],
  templateUrl: './nutritionniste.component.html',
  styleUrl: './nutritionniste.component.scss',
})
export class NutritionnisteComponent {
  private readonly patientService = inject(PatientService);
  private readonly regimeService = inject(RegimeService);
  private readonly nutrition = inject(NutritionService);

  /** Who is logged in, read from the session signal: it updates as soon as the account is changed. */
  readonly moi = inject(AuthService).utilisateur;
  readonly recherche = signal('');
  readonly charge = this.patientService.charge;
  readonly demandes = this.patientService.demandes;
  readonly total = computed(() => this.patientService.patients().length);
  /** ?ok=fin-de-suivi after ending a follow-up from the patient's page. */
  readonly confirmation =
    inject(ActivatedRoute).snapshot.queryParamMap.get('ok') === 'fin-de-suivi'
      ? 'Suivi arrêté : le patient compose de nouveau lui-même ses semaines.'
      : inject(ActivatedRoute).snapshot.queryParamMap.get('ok') === 'compte'
        ? 'Votre compte est enregistré.'
        : null;

  readonly patients = computed(() => {
    const terme = normaliser(this.recherche());
    return this.patientService.patients().filter((p) => {
      const texte = [p.prenom, p.nom, ...p.regimes.map((r) => this.regimeService.getById(r)?.name ?? r)].join(' ');
      return normaliser(texte).includes(terme);
    });
  });

  constructor() {
    // Requests change when other dietitians take patients: reload on every visit.
    this.patientService.charger().subscribe({ error: () => undefined });
  }

  chercher(evenement: Event): void {
    this.recherche.set((evenement.target as HTMLInputElement).value);
  }

  imc(p: Patient): number {
    return this.nutrition.imc(p.poids, p.taille);
  }

  trackById(_: number, p: DemandeSuivi): number {
    return p.id;
  }
}
