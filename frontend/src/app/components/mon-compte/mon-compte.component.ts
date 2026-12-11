import { Component, inject, signal } from '@angular/core';
import { NgIf } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { motsDePasseIdentiquesValidator } from '../../validators/mots-de-passe-identiques.validator';

/**
 * Page /nutritionniste/compte: the dietitian changes their name, e-mail, phone, address and,
 * optionally, password. The professional number is shown but not editable: an administrator checked it.
 * The current password is asked every time (the API checks it), so an open session left on a shared
 * computer can't be used to take the account over.
 */
@Component({
  selector: 'app-mon-compte',
  imports: [NgIf, ReactiveFormsModule, RouterLink],
  templateUrl: './mon-compte.component.html',
  styleUrl: './mon-compte.component.scss',
})
export class MonCompteComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly moi = this.auth.utilisateur;
  readonly envoi = signal(false);
  readonly erreur = signal<string | null>(null);
  soumis = false;

  readonly form = inject(FormBuilder).nonNullable.group(
    {
      prenom: [this.moi()?.prenom ?? '', [Validators.required, Validators.maxLength(80)]],
      nom: [this.moi()?.nom ?? '', [Validators.required, Validators.maxLength(80)]],
      email: [this.moi()?.email ?? '', [Validators.required, Validators.email]],
      telephone: [this.moi()?.telephone ?? '', [Validators.required, Validators.minLength(6), Validators.maxLength(30)]],
      adresse: [this.moi()?.adresse ?? '', Validators.maxLength(255)],
      // Optional: empty keeps the current password. minLength ignores an empty value.
      nouveauMotDePasse: ['', [Validators.minLength(8), Validators.maxLength(128)]],
      confirmation: [''],
      motDePasseActuel: ['', Validators.required],
    },
    { validators: motsDePasseIdentiquesValidator('nouveauMotDePasse', 'confirmation') },
  );
  readonly c = this.form.controls;

  /** An error shows once the field was left or the form submitted. */
  montrer(nom: keyof typeof this.c): boolean {
    const champ = this.c[nom];
    return champ.invalid && (champ.touched || this.soumis);
  }

  get confirmationDifferente(): boolean {
    return this.form.hasError('motsDePasseDifferents') && (this.c.confirmation.touched || this.soumis);
  }

  enregistrer(): void {
    this.soumis = true;
    this.erreur.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      // Focus the first wrong field, in the order of the form.
      const ordre = ['prenom', 'nom', 'email', 'telephone', 'adresse', 'nouveauMotDePasse', 'confirmation', 'motDePasseActuel'] as const;
      const premier = ordre.find((n) => this.c[n].invalid || (n === 'confirmation' && this.form.hasError('motsDePasseDifferents')));
      if (premier) document.getElementById(premier)?.focus();
      return;
    }
    const v = this.form.getRawValue();
    this.envoi.set(true);
    this.auth
      .modifierCompte({
        prenom: v.prenom.trim(),
        nom: v.nom.trim(),
        email: v.email.trim(),
        telephone: v.telephone.trim() || null,
        adresse: v.adresse.trim() || null,
        motDePasseActuel: v.motDePasseActuel,
        nouveauMotDePasse: v.nouveauMotDePasse || null,
      })
      .subscribe({
        next: () => this.router.navigate(['/nutritionniste'], { queryParams: { ok: 'compte' } }),
        error: (e: Error) => {
          this.envoi.set(false);
          this.erreur.set(e.message);
          this.c.motDePasseActuel.reset();
          document.getElementById('motDePasseActuel')?.focus();
        },
      });
  }
}
