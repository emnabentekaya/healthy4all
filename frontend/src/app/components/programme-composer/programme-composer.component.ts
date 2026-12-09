import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { DatePipe, DecimalPipe, NgFor, NgIf } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CRENEAUX, CRENEAU_LABELS, CRENEAU_MOMENT, ComposantAjustable, Creneau, Plat } from '../../models/plat.model';
import { StatutJour } from '../../models/programme.model';
import { ErreurApi } from '../../interceptors/erreur-api.interceptor';
import { PatientService } from '../../services/patient.service';
import { Composant, LigneProgrammeAffichee, PlanPatientService, lundisAVenir } from '../../services/plan-patient.service';
import { PlatService } from '../../services/plat.service';
import { Bornes, PortionService } from '../../services/portion.service';
import { ProgrammeService } from '../../services/programme.service';
import { ObjectifsJaugesComponent } from '../objectifs-jauges/objectifs-jauges.component';
import { PortionStepperComponent } from '../portion-stepper/portion-stepper.component';

/**
 * Pages /nutritionniste/patients/:id/programmes/nouveau and …/programmes/:programmeId.
 * The dietitian picks meals per day and slot, adjusts the main protein and carb of each one,
 * and sees the day against the patient's targets. The week and its rules are in PlanPatientService.
 * Saving orders the week for the patient (the API checks the rules again).
 */
@Component({
  selector: 'app-programme-composer',
  imports: [NgFor, NgIf, DatePipe, DecimalPipe, RouterLink, ObjectifsJaugesComponent, PortionStepperComponent],
  templateUrl: './programme-composer.component.html',
  styleUrl: './programme-composer.component.scss',
})
export class ProgrammeComposerComponent {
  readonly plan = inject(PlanPatientService);
  private readonly platService = inject(PlatService);
  private readonly portionService = inject(PortionService);
  private readonly programmeService = inject(ProgrammeService);
  private readonly patientService = inject(PatientService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly creneaux = CRENEAUX;
  readonly creneauLabels = CRENEAU_LABELS;
  readonly creneauMoment = CRENEAU_MOMENT;
  readonly statutLabels: Record<StatutJour, string> = {
    vide: 'aucun repas',
    cible: 'dans les objectifs',
    ecart: 'à ajuster',
  };
  readonly chargement = this.platService.chargement;
  readonly patient = this.plan.patient;
  readonly jours = this.plan.jours;

  // UI state of this page only.
  readonly jourActif = signal(0);
  readonly message = signal<{ type: 'ok' | 'warn'; texte: string } | null>(null);
  /** Meal chosen in each slot's drop-down, before "Ajouter". */
  readonly choix = signal<Partial<Record<Creneau, number>>>({});
  readonly copieVers = signal<string>('tous');

  readonly enModification = computed(() => this.plan.programmeId() !== null);

  /** Upcoming Mondays, plus the plan's own week when it is older. */
  readonly semaines = computed(() => {
    const liste = lundisAVenir();
    const actuelle = this.plan.semaineDu();
    return liste.includes(actuelle) ? liste : [actuelle, ...liste];
  });

  readonly candidats = computed(() => {
    const plats = this.plan.candidats();
    return Object.fromEntries(CRENEAUX.map((c) => [c, plats.filter((p) => p.creneaux.includes(c))])) as Record<
      Creneau,
      Plat[]
    >;
  });

  readonly lignesDuJour = computed(() => {
    const jour = this.jourActif();
    const lignes = this.plan.lignesAffichees().filter((l) => l.ligne.jour === jour);
    return Object.fromEntries(CRENEAUX.map((c) => [c, lignes.filter((l) => l.ligne.creneau === c)])) as Record<
      Creneau,
      LigneProgrammeAffichee[]
    >;
  });

  readonly apportsDuJour = computed(() => this.plan.apportsParJour()[this.jourActif()]);
  readonly platsDuJour = computed(() => this.plan.lignes().filter((l) => l.jour === this.jourActif()).length);

  /** false until the patient and their weeks have arrived from the API. */
  readonly pret = signal(false);
  readonly envoi = signal(false);
  /** Problems listed by the API when it refuses the week. */
  readonly erreursApi = signal<string[]>([]);

  constructor() {
    const patientId = Number(this.route.snapshot.paramMap.get('id'));
    const programmeId = this.route.snapshot.paramMap.get('programmeId');
    // Wait for the patients, then load this patient's weeks (to know the taken Mondays and,
    // when editing, the week itself) before opening the plan.
    let ouvert = false;
    effect(() => {
      if (!this.patientService.charge() || ouvert) {
        return;
      }
      ouvert = true;
      untracked(() => {
        if (!this.patientService.parId(patientId)) {
          this.router.navigate(['/nutritionniste']);
          return;
        }
        this.programmeService.charger(patientId).subscribe({
          next: () => {
            const programme = programmeId === null ? undefined : this.programmeService.parId(Number(programmeId));
            // Only a week not delivered yet can change.
            if (programmeId !== null && programme?.statut !== 'validee') {
              this.router.navigate(['/nutritionniste/patients', patientId]);
              return;
            }
            this.plan.ouvrir(patientId, programme);
            this.pret.set(true);
          },
          error: () => this.router.navigate(['/nutritionniste/patients', patientId]),
        });
      });
    });
  }

  /** "2026-12-07" → Date in local time. */
  date(iso: string): Date {
    const [a, m, j] = iso.split('-').map(Number);
    return new Date(a, m - 1, j);
  }

  semaineLibre(semaine: string): boolean {
    const p = this.patient();
    return !!p && this.programmeService.semaineLibre(p.id, semaine, this.plan.programmeId());
  }

  choisirSemaine(evenement: Event): void {
    this.plan.choisirSemaine((evenement.target as HTMLSelectElement).value);
  }

  choisirJour(index: number): void {
    this.jourActif.set(index);
    this.message.set(null);
  }

  choisirPlat(creneau: Creneau, evenement: Event): void {
    const id = Number((evenement.target as HTMLSelectElement).value);
    this.choix.update((c) => ({ ...c, [creneau]: id || undefined }));
  }

  ajouter(creneau: Creneau): void {
    const plat = this.platService.parId(this.choix()[creneau] ?? -1);
    if (!plat) {
      this.message.set({ type: 'warn', texte: 'Choisissez un plat dans la liste.' });
      return;
    }
    const resultat = this.plan.ajouter(this.jourActif(), creneau, plat);
    this.message.set(resultat.ok ? null : { type: 'warn', texte: resultat.raison });
    if (resultat.ok) {
      this.choix.update((c) => ({ ...c, [creneau]: undefined }));
    }
  }

  retirer(l: LigneProgrammeAffichee): void {
    this.plan.retirer(l.ligne.jour, l.ligne.creneau, l.plat.id);
  }

  changerPortion(l: LigneProgrammeAffichee, composant: Composant, grammes: number): void {
    this.plan.changerPortion(l.ligne.jour, l.ligne.creneau, l.plat.id, composant, grammes);
  }

  readonly roles: Composant[] = ['proteine', 'glucide'];

  composant(plat: Plat, role: Composant): ComposantAjustable | undefined {
    return this.plan.composantDe(plat, role);
  }

  bornes(composant: ComposantAjustable): Bornes {
    return this.portionService.bornes(composant);
  }

  ajusterJour(): void {
    const resultat = this.plan.ajusterJour(this.jourActif());
    if (!resultat.ok) {
      this.message.set({ type: 'warn', texte: resultat.raison });
      return;
    }
    const statut = this.plan.statutsJours()[this.jourActif()];
    this.message.set(
      statut === 'cible'
        ? { type: 'ok', texte: 'Portions ajustées : la journée est dans les objectifs.' }
        : {
            type: 'warn',
            texte:
              "Portions ajustées au plus près, mais la journée reste hors objectifs : changez de plat ou ajoutez une collation (les portions vont de la moitié au double du standard, et les lipides ne s'ajustent pas).",
          },
    );
  }

  portionsStandard(): void {
    this.plan.portionsStandard(this.jourActif());
    this.message.set({ type: 'ok', texte: 'Portions standard rétablies pour ce jour.' });
  }

  choisirCopie(evenement: Event): void {
    this.copieVers.set((evenement.target as HTMLSelectElement).value);
  }

  copier(): void {
    const source = this.jourActif();
    const valeur = this.copieVers();
    const cibles = valeur === 'tous' ? [0, 1, 2, 3, 4, 5, 6].filter((j) => j !== source) : [Number(valeur)];
    const noms = valeur === 'tous' ? 'tous les autres jours' : this.jours()[Number(valeur)].nom.toLowerCase();
    if (confirm(`Remplacer les repas de ${noms} par ceux de ${this.jours()[source].nom.toLowerCase()} ?`)) {
      this.plan.copierJour(source, cibles);
      this.message.set({ type: 'ok', texte: `Journée copiée vers ${noms}.` });
    }
  }

  enregistrer(): void {
    const patientId = this.patient()?.id;
    this.erreursApi.set([]);
    try {
      this.envoi.set(true);
      this.plan.enregistrer().subscribe({
        next: () => this.router.navigate(['/nutritionniste/patients', patientId], { queryParams: { ok: 'programme' } }),
        error: (e: Error) => {
          this.erreursApi.set(e instanceof ErreurApi && e.erreurs.length ? e.erreurs : [e.message]);
          this.envoi.set(false);
        },
      });
    } catch (e) {
      this.envoi.set(false);
      this.message.set({ type: 'warn', texte: (e as Error).message });
    }
  }

  abandonner(): void {
    const patientId = this.patient()?.id;
    if (!this.plan.lignes().length || confirm('Abandonner les changements de cette semaine ?')) {
      this.plan.fermer();
      this.router.navigate(['/nutritionniste/patients', patientId]);
    }
  }

  trackByLigne(_: number, l: LigneProgrammeAffichee): number {
    return l.plat.id;
  }

  trackById(_: number, p: Plat): number {
    return p.id;
  }
}
