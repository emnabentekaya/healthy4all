import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from '../services/auth.service';

/**
 * Adds "Authorization: Bearer <token>" to every call to our API while someone is logged in,
 * so services never deal with the token themselves.
 * If the API still answers 401 to a request that carried a token (expired, or signed with an
 * old secret), the session is cleared and the user is sent to the login page, then back to
 * the page they were on. A 401 without a token (wrong password on the login form) is left to
 * the page that made the call.
 * Registered last in app.config.ts, so it sees the API's raw error before erreurApiInterceptor
 * turns it into a French message.
 */
export const jetonInterceptor: HttpInterceptorFn = (requete, suivant) => {
  if (!requete.url.startsWith(environment.apiUrl)) {
    return suivant(requete); // never send the token to another site
  }
  const auth = inject(AuthService);
  const router = inject(Router);
  const jeton = auth.jetonValide();
  const envoi = jeton ? requete.clone({ setHeaders: { Authorization: `Bearer ${jeton}` } }) : requete;

  return suivant(envoi).pipe(
    catchError((erreur: HttpErrorResponse) => {
      if (erreur.status === 401 && jeton) {
        auth.deconnexion();
        router.navigate(['/connexion'], { queryParams: { retour: router.url, expiree: 1 } });
      }
      return throwError(() => erreur);
    }),
  );
};
