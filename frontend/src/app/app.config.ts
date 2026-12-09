import { ApplicationConfig, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeFr from '@angular/common/locales/fr';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideRouter, withInMemoryScrolling } from '@angular/router';

import { routes } from './app.routes';
import { casseInterceptor } from './interceptors/casse.interceptor';
import { erreurApiInterceptor } from './interceptors/erreur-api.interceptor';
import { jetonInterceptor } from './interceptors/jeton.interceptor';

// French number formatting for built-in pipes: `{{ 2.5 | number }}` shows "2,5".
registerLocaleData(localeFr);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    { provide: LOCALE_ID, useValue: 'fr' },
    // Interceptors run in this order on the way out, and in reverse on the way back:
    // the token one adds the Authorization header and sees a 401 first, the error one then turns
    // the API's raw answer into a French message, the case one converts the keys of good answers.
    provideHttpClient(withFetch(), withInterceptors([casseInterceptor, erreurApiInterceptor, jetonInterceptor])),
    provideRouter(
      routes,
      // Scroll to the top on each new page, and to #fragment for links like "/#specialites".
      withInMemoryScrolling({ anchorScrolling: 'enabled', scrollPositionRestoration: 'enabled' }),
    ),
  ],
};
