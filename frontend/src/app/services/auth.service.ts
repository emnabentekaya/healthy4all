import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  CompteModification,
  InscriptionNutritionniste,
  InscriptionPatient,
  JetonReponse,
  Session,
  Utilisateur,
} from '../models/auth.model';
import { Auteur } from '../models/plat.model';
import { StockageService } from './stockage.service';

/**
 * Who is logged in. The session (token + user) is a signal: the header, the guards and the
 * interceptor read it, and they all update by themselves on login and logout.
 * Kept in localStorage (`hfa.session`) so a reload doesn't log the user out; an expired session
 * is dropped on start-up and ignored afterwards.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly stockage = inject(StockageService);
  private readonly url = `${environment.apiUrl}/auth`;

  private readonly _session = signal<Session | null>(this.sessionEnregistree());

  readonly utilisateur = computed(() => this._session()?.utilisateur ?? null);
  readonly connecte = computed(() => this._session() !== null);
  readonly estAdmin = computed(() => this.utilisateur()?.role === 'admin');
  readonly estNutritionniste = computed(() => this.utilisateur()?.role === 'nutritionniste');
  readonly estClient = computed(() => this.utilisateur()?.role === 'client');
  /** A patient followed by a dietitian: she composes their weeks, they don't order themselves. */
  readonly estSuivi = computed(() => this.utilisateur()?.nutritionnisteId != null);

  /**
   * May the logged-in user change or delete this meal or food? An administrator: always. A dietitian:
   * only what she created. Same rule as the API (services/plats.py `peut_gerer`), which checks it
   * again: this only hides buttons that would be refused.
   */
  peutGerer(objet: { auteur?: Auteur | null }): boolean {
    const moi = this.utilisateur();
    return !!moi && (moi.role === 'admin' || (moi.role === 'nutritionniste' && objet.auteur?.id === moi.id));
  }

  constructor() {
    effect(() => {
      const session = this._session();
      if (session) {
        this.stockage.ecrire('session', session);
      } else {
        this.stockage.effacer('session');
      }
    });
  }

  /**
   * The API expects an OAuth2 form (`username`, `password`), not JSON: it is the standard
   * format, and the one Swagger UI's "Authorize" button sends.
   * The body is a string, so casseInterceptor leaves it alone (it only converts objects), and
   * URLSearchParams encodes every character, "+" and "&" in a password included.
   */
  connexion(email: string, motDePasse: string): Observable<Utilisateur> {
    const corps = new URLSearchParams({ username: email.trim(), password: motDePasse }).toString();
    const entetes = new HttpHeaders({ 'Content-Type': 'application/x-www-form-urlencoded' });
    return this.http.post<JetonReponse>(`${this.url}/connexion`, corps, { headers: entetes }).pipe(
      map((reponse) => {
        this._session.set({
          jeton: reponse.accessToken,
          expireLe: Date.now() + reponse.expireDans * 1000,
          utilisateur: reponse.utilisateur,
        });
        return reponse.utilisateur;
      }),
    );
  }

  /** Patient sign-up; the account is active at once, so the caller can log in right after. */
  inscription(donnees: InscriptionPatient): Observable<Utilisateur> {
    return this.http.post<Utilisateur>(`${this.url}/inscription`, donnees);
  }

  /** Dietitian sign-up: the account waits for an administrator before it can log in. */
  inscriptionNutritionniste(donnees: InscriptionNutritionniste): Observable<Utilisateur> {
    return this.http.post<Utilisateur>(`${this.url}/inscription-nutritionniste`, donnees);
  }

  /**
   * Reloads the account from the API (GET /auth/moi). A dietitian may have taken the patient in
   * charge since they logged in: the session would otherwise keep the old state until next login.
   */
  rafraichir(): Observable<Utilisateur> {
    return this.http.get<Utilisateur>(`${this.url}/moi`).pipe(tap((u) => this.remplacerUtilisateur(u)));
  }

  /** Changes one's own account (PUT /auth/moi); the session keeps the token and shows the new values. */
  modifierCompte(donnees: CompteModification): Observable<Utilisateur> {
    return this.http.put<Utilisateur>(`${this.url}/moi`, donnees).pipe(tap((u) => this.remplacerUtilisateur(u)));
  }

  /** A patient asks for a dietitian (true) or withdraws (false, which also ends a follow-up). */
  changerSuivi(souhaiteSuivi: boolean): Observable<Utilisateur> {
    return this.http
      .put<Utilisateur>(`${this.url}/moi/suivi`, { souhaiteSuivi })
      .pipe(tap((u) => this.remplacerUtilisateur(u)));
  }

  deconnexion(): void {
    this._session.set(null);
  }

  /**
   * The token to send, or null if there is none or it has expired. An expired session is
   * cleared here, so the header and the guards stop showing the user as logged in.
   */
  jetonValide(): string | null {
    const session = this._session();
    if (!session) {
      return null;
    }
    if (session.expireLe <= Date.now()) {
      this.deconnexion();
      return null;
    }
    return session.jeton;
  }

  private remplacerUtilisateur(utilisateur: Utilisateur): void {
    this._session.update((session) => (session ? { ...session, utilisateur } : session));
  }

  private sessionEnregistree(): Session | null {
    const session = this.stockage.lire<Session | null>('session', null);
    return session && session.jeton && session.expireLe > Date.now() ? session : null;
  }
}
