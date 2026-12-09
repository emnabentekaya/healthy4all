import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/**
 * Admin pages need an administrator's token: the API refuses catalogue changes without one.
 * Otherwise, go to the login page, remembering the page asked for (`retour`) so the user lands
 * there after logging in. `role=admin` tells the login page to explain why a logged-in client
 * was sent there.
 * This only hides pages: the real protection is the API, which checks the token on every call.
 */
export const adminGuard: CanActivateFn = (_route, etat) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.jetonValide() && auth.estAdmin()) {
    return true;
  }
  const queryParams: Record<string, string> = { retour: etat.url };
  if (auth.connecte()) {
    queryParams['role'] = 'admin';
  }
  return router.createUrlTree(['/connexion'], { queryParams });
};
