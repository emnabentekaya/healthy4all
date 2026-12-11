import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/**
 * `/espace` is the patients' space. An admin or a dietitian who lands there (header, a "Mon espace"
 * link on another page, a typed URL) is sent straight to their own space instead of a notice.
 * Visitors and patients stay: the page itself handles them.
 */
export const espacePatientGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  if (!auth.jetonValide()) {
    return true;
  }
  if (auth.estAdmin()) {
    return inject(Router).createUrlTree(['/admin/plats']);
  }
  if (auth.estNutritionniste()) {
    return inject(Router).createUrlTree(['/nutritionniste']);
  }
  return true;
};
