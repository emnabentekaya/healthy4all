import { Component, inject, signal } from '@angular/core';
import { NgIf } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { Utilisateur } from '../../models/auth.model';
import { AuthService } from '../../services/auth.service';

/**
 * Login page. Reached from the header, or sent here by adminGuard / the token interceptor with
 * `?retour=/admin/plats` (page to go back to), `?role=admin` (a client tried an admin page)
 * or `?expiree=1` (the session ran out).
 */
@Component({
  selector: 'app-connexion',
  imports: [NgIf, ReactiveFormsModule, RouterLink],
  templateUrl: './connexion.component.html',
  styleUrl: './connexion.component.scss',
})
export class ConnexionComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly utilisateur = this.auth.utilisateur;

  private readonly parametres = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  readonly expiree = toSignal(this.route.queryParamMap.pipe(map((p) => p.has('expiree'))), { initialValue: false });
  readonly adminDemande = toSignal(this.route.queryParamMap.pipe(map((p) => p.get('role') === 'admin')), {
    initialValue: false,
  });

  readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    motDePasse: ['', Validators.required],
  });

  readonly envoi = signal(false);
  readonly erreur = signal<string | null>(null);
  readonly motDePasseVisible = signal(false);

  get email() {
    return this.form.controls.email;
  }

  get motDePasse() {
    return this.form.controls.motDePasse;
  }

  seConnecter(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      document.getElementById(this.email.invalid ? 'email' : 'mot-de-passe')?.focus();
      return;
    }
    this.envoi.set(true);
    this.erreur.set(null);
    const { email, motDePasse } = this.form.getRawValue();
    this.auth.connexion(email, motDePasse).subscribe({
      next: (utilisateur) => this.router.navigateByUrl(this.destination(utilisateur)),
      error: (e: Error) => {
        // Message from the API ("E-mail ou mot de passe incorrect.") via erreurApiInterceptor.
        this.erreur.set(e.message);
        this.envoi.set(false);
        this.motDePasse.reset();
        document.getElementById('mot-de-passe')?.focus();
      },
    });
  }

  seDeconnecter(): void {
    this.auth.deconnexion();
  }

  /**
   * Back to the page asked for, if it is one of ours (starts with a single "/": never an outside
   * address put in the link). An admin page is only worth it for an admin; otherwise the
   * natural home of the role.
   */
  private destination(utilisateur: Utilisateur): string {
    const retour = this.parametres().get('retour');
    const interne = !!retour && retour.startsWith('/') && !retour.startsWith('//');
    if (interne && (utilisateur.role === 'admin' || !retour.startsWith('/admin'))) {
      return retour;
    }
    return utilisateur.role === 'admin' ? '/admin/plats' : '/espace';
  }
}
