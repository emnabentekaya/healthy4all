import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { map } from 'rxjs';
import { environment } from '../../environments/environment';

/**
 * The API names its fields in snake_case (graisses_saturees, aliment_id), as Python does; the
 * Angular models use camelCase (graissesSaturees, alimentId), as TypeScript does. This interceptor
 * converts the keys on the way out (request body) and on the way back (response body), only for
 * calls to our API: models, services and components never see snake_case.
 * Only keys change, never values ("petit-dejeuner" stays as it is).
 */
export const casseInterceptor: HttpInterceptorFn = (requete, suivant) => {
  if (!requete.url.startsWith(environment.apiUrl)) {
    return suivant(requete);
  }
  const envoi = requete.body ? requete.clone({ body: convertirCles(requete.body, versSnake) }) : requete;
  return suivant(envoi).pipe(
    map((evenement) =>
      evenement instanceof HttpResponse && evenement.body
        ? evenement.clone({ body: convertirCles(evenement.body, versCamel) })
        : evenement,
    ),
  );
};

/** graissesSaturees → graisses_saturees (pour100g has no capital letter, so it stays the same). */
export function versSnake(cle: string): string {
  return cle.replace(/[A-Z]/g, (lettre) => '_' + lettre.toLowerCase());
}

/** graisses_saturees → graissesSaturees. */
export function versCamel(cle: string): string {
  return cle.replace(/_([a-z0-9])/g, (_, lettre: string) => lettre.toUpperCase());
}

/** Converts the keys of every object, at every depth (meals contain ingredients, which contain…). */
export function convertirCles(valeur: unknown, convertir: (cle: string) => string): unknown {
  if (Array.isArray(valeur)) {
    return valeur.map((v) => convertirCles(v, convertir));
  }
  if (valeur !== null && typeof valeur === 'object') {
    return Object.fromEntries(
      Object.entries(valeur).map(([cle, v]) => [convertir(cle), convertirCles(v, convertir)]),
    );
  }
  return valeur;
}
