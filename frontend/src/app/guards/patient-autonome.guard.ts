import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/**
 * The composer is for patients who compose their own weeks. A patient followed by a dietitian
 * (she composes for them) and the other roles go to /espace, which explains why.
 * Placed after connecteGuard, so the user is known here. The API refuses the same orders anyway.
 */
export const patientAutonomeGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  if (auth.estClient() && !auth.estSuivi()) {
    return true;
  }
  return inject(Router).createUrlTree(['/espace']);
};
