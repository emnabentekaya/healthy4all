import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';

/**
 * Central error handling for our API: whatever went wrong, services and components receive an
 * Error whose message is ready to show in French. The API already writes its business messages
 * in French ({"detail": "Un plat s'appelle déjà « … »."}); this only adds the cases it can't:
 * server unreachable, and the list format of validation errors (422).
 * When a business rule fails, the API also lists every problem ("erreurs": orders, weeks):
 * they travel in ErreurApi.erreurs so the page can show them all.
 */
export class ErreurApi extends Error {
  constructor(
    message: string,
    readonly statut: number,
    readonly erreurs: string[] = [],
  ) {
    super(message);
  }
}

export const erreurApiInterceptor: HttpInterceptorFn = (requete, suivant) => {
  if (!requete.url.startsWith(environment.apiUrl)) {
    return suivant(requete);
  }
  return suivant(requete).pipe(
    catchError((erreur: HttpErrorResponse) => {
      const liste = erreur.error?.erreurs;
      return throwError(
        () => new ErreurApi(messageErreur(erreur), erreur.status, Array.isArray(liste) ? liste : []),
      );
    }),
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
