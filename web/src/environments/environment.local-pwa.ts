// Production build sa service workerom za lokalno testiranje PWA (npm run pwa:local).
// API ide preko /api, a scripts/serve-pwa.mjs ga prosljeđuje na pravi backend.
export const environment = {
  production: true,
  enableServiceWorker: true,
  apiBaseUrl: '/api',
};
