import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/**
 * Pages that need an account (ordering: orders are saved in the database, under the account).
 * Otherwise, the login page, which brings the user back here afterwards (`retour`).
 */
export const connecteGuard: CanActivateFn = (_route, etat) => {
  const auth = inject(AuthService);
  if (auth.jetonValide()) {
    return true;
  }
  return inject(Router).createUrlTree(['/connexion'], { queryParams: { retour: etat.url } });
};
