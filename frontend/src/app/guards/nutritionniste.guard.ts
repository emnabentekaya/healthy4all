import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/**
 * Dietitian space: a validated dietitian's token (a dietitian waiting for validation can't log in,
 * the API refuses her). Otherwise the login page, with `role=nutritionniste` when someone with
 * another role is logged in, so the page can say why.
 */
export const nutritionnisteGuard: CanActivateFn = (_route, etat) => {
  const auth = inject(AuthService);
  if (auth.jetonValide() && auth.estNutritionniste()) {
    return true;
  }
  const queryParams: Record<string, string> = { retour: etat.url };
  if (auth.connecte()) {
    queryParams['role'] = 'nutritionniste';
  }
  return inject(Router).createUrlTree(['/connexion'], { queryParams });
};
