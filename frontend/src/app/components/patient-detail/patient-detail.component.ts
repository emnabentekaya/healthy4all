import { Component, computed, effect, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe, NgFor, NgIf } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { STATUT_LABELS } from '../../models/commande.model';
import { ACTIVITE_LABELS, SEXE_LABELS } from '../../models/patient.model';
import { Programme } from '../../models/programme.model';
import { AlimentService } from '../../services/aliment.service';
import { CATEGORIE_IMC_LABELS, NutritionService } from '../../services/nutrition.service';
import { PatientService } from '../../services/patient.service';
import { PlanPatientService } from '../../services/plan-patient.service';
import { ProgrammeService } from '../../services/programme.service';
import { PrixPipe } from '../../pipes/prix.pipe';
import { RegimeNomPipe } from '../../pipes/regime-nom.pipe';

const MESSAGES: Record<string, string> = {
  cree: 'Patient pris en charge. Vous pouvez maintenant composer sa semaine.',
  modifie: 'Dossier enregistré.',
  programme: 'Semaine enregistrée et commandée pour le patient.',
};

/** Page /nutritionniste/patients/:id: the patient's file and the weeks composed for them. */
@Component({
  selector: 'app-patient-detail',
  imports: [NgFor, NgIf, DatePipe, DecimalPipe, RouterLink, PrixPipe, RegimeNomPipe],
  templateUrl: './patient-detail.component.html',
  styleUrl: './patient-detail.component.scss',
})
export class PatientDetailComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly patientService = inject(PatientService);
  private readonly programmeService = inject(ProgrammeService);
  private readonly planPatient = inject(PlanPatientService);
  private readonly alimentService = inject(AlimentService);
  private readonly nutrition = inject(NutritionService);

  readonly sexeLabels = SEXE_LABELS;
  readonly activiteLabels = ACTIVITE_LABELS;
  readonly categorieLabels = CATEGORIE_IMC_LABELS;
  readonly statutLabels = STATUT_LABELS;
  readonly erreur = signal<string | null>(null);

  private readonly id = toSignal(this.route.paramMap.pipe(map((p) => Number(p.get('id')))), { initialValue: NaN });
  readonly message = MESSAGES[this.route.snapshot.queryParamMap.get('ok') ?? ''] ?? null;

  readonly patient = computed(() => this.patientService.parId(this.id()));

  readonly imc = computed(() => {
    const p = this.patient();
    return p ? this.nutrition.imc(p.poids, p.taille) : 0;
  });

  readonly categorie = computed(() => this.nutrition.categorieImc(this.imc()));

  readonly alimentsNonAimes = computed(() =>
    (this.patient()?.alimentsExclus ?? []).flatMap((id) => this.alimentService.familleParId(id)?.nom ?? []),
  );

  readonly repartition = computed(() => {
    const o = this.patient()?.objectifs;
    return o
      ? {
          proteines: this.nutrition.pourcentageEnergie(o.proteines, 'proteines', o.calories),
          glucides: this.nutrition.pourcentageEnergie(o.glucides, 'glucides', o.calories),
          lipides: this.nutrition.pourcentageEnergie(o.lipides, 'lipides', o.calories),
        }
      : null;
  });

  readonly programmes = computed(() => {
    this.programmeService.programmes(); // dependency
    return this.programmeService
      .duPatient(this.id())
      .map((programme) => ({ programme, ...this.planPatient.bilan(programme) }));
  });

  constructor() {
    // Patients come from the API: leave only once the list has arrived without this one
    // (someone else's patient, or a follow-up that ended).
    effect(() => {
      if (this.patientService.charge() && !this.patient()) {
        this.router.navigate(['/nutritionniste']);
      }
    });
    effect(() => {
      const id = this.id();
      if (Number.isInteger(id)) {
        this.programmeService.charger(id).subscribe({ error: (e: Error) => this.erreur.set(e.message) });
      }
    });
  }

  /** "2026-12-07" → Date, in local time (new Date("2026-12-07") would be UTC midnight). */
  date(iso: string): Date {
    const [a, m, j] = iso.split('-').map(Number);
    return new Date(a, m - 1, j);
  }

  terminerSuivi(): void {
    const p = this.patient();
    if (
      p &&
      confirm(`Arrêter le suivi de ${p.prenom} ${p.nom} ? Les semaines pas encore livrées seront annulées et le patient composera de nouveau lui-même ses semaines.`)
    ) {
      this.patientService.terminerSuivi(p.id).subscribe({
        next: () => this.router.navigate(['/nutritionniste'], { queryParams: { ok: 'fin-de-suivi' } }),
        error: (e: Error) => this.erreur.set(e.message),
      });
    }
  }

  /** A week not delivered yet is removed: it simply won't be delivered. */
  supprimerProgramme(programme: Programme): void {
    if (confirm('Supprimer cette semaine ? Elle ne sera pas livrée au patient.')) {
      this.erreur.set(null);
      this.programmeService
        .supprimer(programme.patientId, programme.id)
        .subscribe({ error: (e: Error) => this.erreur.set(e.message) });
    }
  }

  trackByProgramme(_: number, item: { programme: Programme }): number {
    return item.programme.id;
  }
}
