import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';

/**
 * Central error handling for our API: whatever went wrong, services and components receive an
 * Error whose message is ready to show in French. The API already writes its business messages
 * in French ({"detail": "Un plat s'appelle déjà « … »."}); this only adds the cases it can't:
 * server unreachable, and the list format of validation errors (422).
 */
export const erreurApiInterceptor: HttpInterceptorFn = (requete, suivant) => {
  if (!requete.url.startsWith(environment.apiUrl)) {
    return suivant(requete);
  }
  return suivant(requete).pipe(
    catchError((erreur: HttpErrorResponse) => throwError(() => new Error(messageErreur(erreur)))),
  );
};

export function messageErreur(erreur: HttpErrorResponse): string {
  if (erreur.status === 0) {
    return 'Le serveur ne répond pas. Vérifiez votre connexion et réessayez.';
  }
  const detail = erreur.error?.detail;
  if (typeof detail === 'string') {
    return detail;
  }
  // FastAPI validation errors: [{ "loc": [...], "msg": "Value error, Les sucres…" }, …]
  if (Array.isArray(detail) && detail.length) {
    return detail.map((e: { msg?: string }) => (e.msg ?? '').replace(/^Value error, /, '')).join(' ');
  }
  if (erreur.status >= 500) {
    return 'Le serveur a rencontré un problème. Réessayez dans un instant.';
  }
  return `La demande a échoué (erreur ${erreur.status}).`;
}
