import { Component, inject, signal } from '@angular/core';
import { NgIf } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { motsDePasseIdentiquesValidator } from '../../validators/mots-de-passe-identiques.validator';

export type TypeCompte = 'patient' | 'nutritionniste';

/**
 * Page /inscription. Two kinds of account with one form:
 * - patient: active at once, logged in right after, can ask for a dietitian's follow-up;
 * - dietitian: phone and professional number required, the account waits for an administrator.
 */
@Component({
  selector: 'app-inscription',
  imports: [NgIf, ReactiveFormsModule, RouterLink],
  templateUrl: './inscription.component.html',
  styleUrl: './inscription.component.scss',
})
export class InscriptionComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly type = signal<TypeCompte>('patient');
  readonly envoi = signal(false);
  readonly erreur = signal<string | null>(null);
  /** Dietitian sign-up done: the page shows "waiting for validation" instead of the form. */
  readonly demandeEnvoyee = signal(false);
  readonly motDePasseVisible = signal(false);

  readonly form = inject(FormBuilder).nonNullable.group(
    {
      prenom: ['', [Validators.required, Validators.maxLength(80)]],
      nom: ['', [Validators.required, Validators.maxLength(80)]],
      email: ['', [Validators.required, Validators.email]],
      motDePasse: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(128)]],
      confirmation: ['', Validators.required],
      telephone: ['', Validators.maxLength(30)],
      adresse: ['', Validators.maxLength(255)],
      souhaiteSuivi: [false],
      numeroProfessionnel: ['', Validators.maxLength(40)],
    },
    { validators: motsDePasseIdentiquesValidator() },
  );

  readonly c = this.form.controls;

  constructor() {
    // ?type=nutritionniste: the homepage's professional banner opens the dietitian form directly.
    const parametres = inject(ActivatedRoute).snapshot.queryParamMap;
    if (parametres.get('type') === 'nutritionniste') {
      this.choisirType('nutritionniste');
    }
    // ?suivi=1: the homepage's "Équilibré" plan includes dietitian follow-up, so the box starts ticked
    // (the patient can still untick it).
    if (parametres.get('suivi') === '1') {
      this.c.souhaiteSuivi.setValue(true);
    }
  }

  /**
   * Phone and professional number are only required for a dietitian: the validators are swapped
   * when the account type changes, instead of keeping two forms.
   */
  choisirType(type: TypeCompte): void {
    this.type.set(type);
    const pro = type === 'nutritionniste';
    this.c.telephone.setValidators(pro ? [Validators.required, Validators.minLength(6), Validators.maxLength(30)] : Validators.maxLength(30));
    this.c.numeroProfessionnel.setValidators(pro ? [Validators.required, Validators.minLength(2), Validators.maxLength(40)] : Validators.maxLength(40));
    this.c.telephone.updateValueAndValidity();
    this.c.numeroProfessionnel.updateValueAndValidity();
    this.erreur.set(null);
  }

  creer(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.focusPremiereErreur();
      return;
    }
    const v = this.form.getRawValue();
    const commun = {
      email: v.email.trim(),
      motDePasse: v.motDePasse,
      prenom: v.prenom.trim(),
      nom: v.nom.trim(),
      adresse: v.adresse.trim() || null,
    };
    this.envoi.set(true);
    this.erreur.set(null);

    if (this.type() === 'nutritionniste') {
      this.auth
        .inscriptionNutritionniste({ ...commun, telephone: v.telephone.trim(), numeroProfessionnel: v.numeroProfessionnel.trim() })
        .subscribe({ next: () => this.demandeEnvoyee.set(true), error: (e: Error) => this.echec(e) });
      return;
    }
    // A patient can use the account at once: sign up, then log in with the same details.
    this.auth
      .inscription({ ...commun, telephone: v.telephone.trim() || null, souhaiteSuivi: v.souhaiteSuivi })
      .pipe(switchMap(() => this.auth.connexion(commun.email, commun.motDePasse)))
      .subscribe({ next: () => this.router.navigateByUrl('/espace'), error: (e: Error) => this.echec(e) });
  }

  private echec(e: Error): void {
    this.erreur.set(e.message);
    this.envoi.set(false);
  }

  /** Same order as the fields on screen. */
  private focusPremiereErreur(): void {
    const ordre: [string, boolean][] = [
      ['prenom', this.c.prenom.invalid],
      ['nom', this.c.nom.invalid],
      ['email', this.c.email.invalid],
      ['mot-de-passe', this.c.motDePasse.invalid],
      ['confirmation', this.c.confirmation.invalid || this.form.hasError('motsDePasseDifferents')],
      ['telephone', this.c.telephone.invalid],
      ['numero', this.c.numeroProfessionnel.invalid],
    ];
    const id = ordre.find(([, invalide]) => invalide)?.[0];
    if (id) {
      document.getElementById(id)?.focus();
    }
  }
}
