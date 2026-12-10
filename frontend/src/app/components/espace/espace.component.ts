import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, NgFor, NgIf } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { ALLERGENES, BUDGET_MAX, BUDGET_MIN } from '../../models/profil.model';
import { Commande, STATUT_LABELS } from '../../models/commande.model';
import { budgetValidator } from '../../validators/budget.validator';
import { AuthService } from '../../services/auth.service';
import { CommandeService } from '../../services/commande.service';
import { PlatService } from '../../services/plat.service';
import { ProfilService } from '../../services/profil.service';
import { RegimeService } from '../../services/regime.service';
import { AlimentService } from '../../services/aliment.service';
import { AlimentsPickerComponent } from '../aliments-picker/aliments-picker.component';
import { PrixPipe } from '../../pipes/prix.pipe';
import { RegimeNomPipe } from '../../pipes/regime-nom.pipe';

/**
 * Page /espace: the patient's follow-up (asked, taken in charge by a dietitian, or none), their
 * profile (diet, budget, allergens, used when they compose their own weeks) and their orders.
 */
@Component({
  selector: 'app-espace',
  imports: [
    NgFor, NgIf, DatePipe, ReactiveFormsModule, RouterLink, PrixPipe, RegimeNomPipe,
    AlimentsPickerComponent,
  ],
  templateUrl: './espace.component.html',
  styleUrl: './espace.component.scss',
})
export class EspaceComponent {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly profilService = inject(ProfilService);
  private readonly regimeService = inject(RegimeService);
  private readonly platService = inject(PlatService);
  private readonly commandeService = inject(CommandeService);
  private readonly auth = inject(AuthService);

  readonly utilisateur = this.auth.utilisateur;
  readonly estClient = this.auth.estClient;
  /** Followed by a dietitian: she composes the weeks, the profile form and the composer are hidden. */
  readonly estSuivi = this.auth.estSuivi;
  readonly suiviEnvoi = signal(false);
  readonly erreur = signal<string | null>(null);

  readonly allergenes = ALLERGENES;
  readonly budgetMin = BUDGET_MIN;
  readonly budgetMax = BUDGET_MAX;
  readonly regimes = this.regimeService.getAll();
  readonly regimesDisponibles = this.platService.regimesDisponibles;
  readonly statutLabels = STATUT_LABELS;
  readonly groupesAliments = inject(AlimentService).famillesParCategorie();

  readonly profilComplet = this.profilService.complet;
  readonly commandes = this.commandeService.commandes;
  readonly enregistre = signal(false);

  /** Set by the guard when the client tried to open the composer without a profile. */
  readonly profilIncomplet = toSignal(
    this.route.queryParamMap.pipe(map((p) => p.get('profil') === 'incomplet')),
    { initialValue: false },
  );

  /**
   * Reactive form, pre-filled with the saved profile.
   * allergenes is a FormArray of booleans, one per entry of ALLERGENES (checked = excluded).
   * alimentsExclus is one control holding a list of ids, filled by the AlimentsPicker child:
   * with ~100 foods, one FormControl per checkbox would be heavy for nothing.
   */
  readonly form = this.fb.group({
    regimeId: [this.regimeService.selected()?.id ?? '', Validators.required],
    budget: [
      this.profilService.budget(),
      [Validators.required, budgetValidator(BUDGET_MIN, BUDGET_MAX)],
    ],
    allergenes: this.fb.array(
      ALLERGENES.map((a) => this.fb.nonNullable.control(this.profilService.allergenes().includes(a))),
    ),
    alimentsExclus: this.fb.nonNullable.control<string[]>(this.profilService.alimentsExclus()),
  });

  constructor() {
    // A dietitian may have taken the patient in charge (or stopped) since they logged in.
    if (this.auth.estClient()) {
      this.auth.rafraichir().subscribe({ error: () => undefined });
      this.commandeService.recharger().subscribe({ error: () => undefined });
    }
  }

  /** Ask for a dietitian, withdraw the request, or stop the follow-up (all the same API call). */
  changerSuivi(souhaite: boolean): void {
    if (!souhaite && this.estSuivi()
      && !confirm("Arrêter le suivi ? Vos semaines pas encore livrées composées par votre diététicienne seront annulées.")) {
      return;
    }
    this.suiviEnvoi.set(true);
    this.erreur.set(null);
    this.auth.changerSuivi(souhaite).subscribe({
      next: () => {
        this.suiviEnvoi.set(false);
        this.commandeService.recharger().subscribe({ error: () => undefined });
      },
      error: (e: Error) => {
        this.suiviEnvoi.set(false);
        this.erreur.set(e.message);
      },
    });
  }

  readonly nombreCommandesActives = computed(
    () => this.commandes().filter((c) => c.statut === 'validee').length,
  );

  get budget() {
    return this.form.controls.budget;
  }

  get regimeId() {
    return this.form.controls.regimeId;
  }

  enregistrer(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched(); // shows every error message at once
      return;
    }
    const valeur = this.form.getRawValue();
    this.regimeService.select(valeur.regimeId);
    this.profilService.enregistrer({
      budget: Number(valeur.budget),
      allergenes: ALLERGENES.filter((_, i) => valeur.allergenes[i]),
      alimentsExclus: valeur.alimentsExclus,
    });
    this.form.markAsPristine();
    this.enregistre.set(true);
  }

  /** Output of the picker → form control. markAsDirty so the "Profil enregistré" message goes away. */
  choisirAliments(ids: string[]): void {
    this.form.controls.alimentsExclus.setValue(ids);
    this.form.controls.alimentsExclus.markAsDirty();
  }

  modifiable(commande: Commande): boolean {
    return this.commandeService.estModifiable(commande);
  }

  annuler(commande: Commande): void {
    if (confirm('Annuler cette commande ? Elle ne sera pas livrée.')) {
      this.erreur.set(null);
      this.commandeService.annuler(commande.id).subscribe({ error: (e: Error) => this.erreur.set(e.message) });
    }
  }

  supprimer(commande: Commande): void {
    if (confirm('Supprimer définitivement cette commande annulée ?')) {
      this.erreur.set(null);
      this.commandeService.supprimer(commande.id).subscribe({ error: (e: Error) => this.erreur.set(e.message) });
    }
  }

  nombrePlats(commande: Commande): number {
    return commande.lignes.reduce((n, l) => n + l.quantite, 0);
  }

  trackById(_: number, commande: Commande): number {
    return commande.id;
  }
}
