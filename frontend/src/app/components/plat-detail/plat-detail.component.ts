import { Component, computed, effect, inject, signal } from '@angular/core';
import { DecimalPipe, NgFor, NgIf } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PlanSemaineService } from '../../services/plan-semaine.service';
import { AjoutSemaineComponent, ChoixAjout } from '../ajout-semaine/ajout-semaine.component';
import { ToastComponent } from '../toast/toast.component';
import { Title } from '@angular/platform-browser';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { PlatService, GRAMMES_PAR_PORTION_GLUCIDES } from '../../services/plat.service';
import { RegimeService } from '../../services/regime.service';
import { ProfilService } from '../../services/profil.service';
import {
  CRENEAU_LABELS,
  Creneau,
  IG_LABELS,
  MICRO_LABELS,
  MICRO_UNITES,
  Micros,
} from '../../models/plat.model';
import { PrixPipe } from '../../pipes/prix.pipe';
import { RegimeNomPipe } from '../../pipes/regime-nom.pipe';

/** Page /plats/:slug: everything about one meal. */
@Component({
  selector: 'app-plat-detail',
  imports: [
    NgFor, NgIf, DecimalPipe, RouterLink, PrixPipe, RegimeNomPipe,
    AjoutSemaineComponent, ToastComponent,
  ],
  templateUrl: './plat-detail.component.html',
  styleUrl: './plat-detail.component.scss',
})
export class PlatDetailComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly platService = inject(PlatService);
  private readonly regimeService = inject(RegimeService);
  private readonly profilService = inject(ProfilService);
  private readonly title = inject(Title);

  /**
   * The :slug route parameter as a signal. We read paramMap (an Observable) rather than a snapshot
   * because Angular reuses this component when going from one meal to another: only the param changes.
   */
  private readonly slug = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('slug') ?? '')),
    { initialValue: '' },
  );

  readonly chargement = this.platService.chargement;
  readonly plat = computed(() => this.platService.parSlug(this.slug()));
  readonly regime = this.regimeService.selected;

  /** null when no diet is selected: then we show no compatibility message at all. */
  readonly compatible = computed(() => {
    const plat = this.plat();
    const regime = this.regime();
    return plat && regime ? this.platService.estCompatible(plat, regime.id) : null;
  });

  /** Allergens of this meal that the client excluded in "Mon espace". */
  readonly allergenesExclus = computed(() => {
    const plat = this.plat();
    return plat ? this.platService.allergenesExclus(plat, this.profilService.allergenes()) : [];
  });

  /** Foods the client said they don't like that this meal contains. */
  readonly alimentsNonAimes = computed(() => {
    const plat = this.plat();
    return plat ? this.platService.alimentsNonAimes(plat, this.profilService.alimentsExclus()) : [];
  });

  /** Carb portions matter for people with diabetes (insulin dosing, carb budget per meal). */
  readonly portionsGlucides = computed(() => {
    const plat = this.plat();
    return plat && this.regime()?.id.startsWith('diabete')
      ? this.platService.portionsGlucides(plat)
      : null;
  });

  // --- "Ajouter à ma semaine" ---
  readonly plan = inject(PlanSemaineService);
  private readonly router = inject(Router);

  /**
   * Context passed by the composer link (?depuis=composer&jour=1&creneau=dejeuner):
   * the back link returns to the week, and the day picker starts on that day and slot.
   */
  private readonly contexte = toSignal(
    this.route.queryParamMap.pipe(
      map((p) => ({
        depuisComposer: p.get('depuis') === 'composer',
        jour: Math.min(6, Math.max(0, Number(p.get('jour')) || 0)),
        creneau: (p.get('creneau') as Creneau | null) ?? null,
      })),
    ),
    { initialValue: { depuisComposer: false, jour: 0, creneau: null } },
  );
  readonly depuisComposer = computed(() => this.contexte().depuisComposer);
  readonly jourInitial = computed(() => this.contexte().jour);
  readonly creneauInitial = computed(() => this.contexte().creneau);

  /**
   * The button is offered for meals the client may add, and to clients without a profile yet
   * (it then takes them to "Mon espace"). Hidden for a meal of another diet, with an excluded allergen
   * or with a food the client doesn't like.
   */
  readonly ajoutable = computed(() => {
    const plat = this.plat();
    return !!plat && (!this.profilService.complet() || this.plan.platsAdaptes().includes(plat));
  });
  readonly dialogueOuvert = signal(false);
  readonly message = signal<{ texte: string; erreur: boolean } | null>(null);

  demanderAjout(): void {
    if (!this.profilService.complet()) {
      this.router.navigate(['/espace'], { queryParams: { profil: 'incomplet' } });
      return;
    }
    this.dialogueOuvert.set(true);
  }

  confirmerAjout(choix: ChoixAjout): void {
    const plat = this.plat();
    if (!plat) {
      return;
    }
    const resultat = this.plan.ajouter(choix.jour, choix.creneau, plat);
    this.message.set(
      resultat.ok
        ? { texte: this.plan.libelleAjout(plat, choix.jour, choix.creneau), erreur: false }
        : { texte: resultat.raison, erreur: true },
    );
  }

  readonly grammesParPortion = GRAMMES_PAR_PORTION_GLUCIDES;
  readonly creneauLabels = CRENEAU_LABELS;
  readonly igLabels = IG_LABELS;
  readonly microLabels = MICRO_LABELS;
  readonly microUnites = MICRO_UNITES;
  readonly microCles = Object.keys(MICRO_LABELS) as (keyof Micros)[];

  constructor() {
    // Runs again whenever plat() changes, so the browser tab shows the meal's name.
    effect(() => {
      const plat = this.plat();
      if (plat) {
        this.title.setTitle(`${plat.nom} · Healthy4all`);
      }
    });
  }
}
