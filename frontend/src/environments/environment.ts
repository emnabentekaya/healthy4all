/**
 * Production settings (npm run build). In Docker, Nginx serves the app and forwards /api/… to the
 * API container, so the API is on the same origin: a relative URL is enough.
 */
export const environment = {
  production: true,
  apiUrl: '/api',
};
