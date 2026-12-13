// Response headers for the Kolyn generated app runtime (/kolyn-runtime/).
// nginx.conf.template carries the production copy; a test keeps the two in step.
// The `sandbox` directive forces an opaque origin even if the page is opened outside our iframe.
export const KOLYN_RUNTIME_PERMISSIONS = 'geolocation=(), camera=(), microphone=(), display-capture=(), clipboard-read=(), clipboard-write=(), '
  + 'payment=(), usb=(), serial=(), midi=(), accelerometer=(), gyroscope=(), magnetometer=(), fullscreen=(), '
  + 'autoplay=(), screen-wake-lock=(), xr-spatial-tracking=()';

/** @param {string} sources explicit origins of this host; 'self' alone is not reliable in an opaque-origin document. */
export const kolynRuntimeCsp = sources => "sandbox allow-scripts; default-src 'none'; "
  + `script-src 'self' ${sources} 'unsafe-inline'; style-src 'self' ${sources} 'unsafe-inline'; font-src 'self' ${sources} data:; `
  + "img-src data: blob:; media-src data: blob:; worker-src blob:; connect-src 'none'; frame-src 'none'; child-src blob:; "
  + "object-src 'none'; manifest-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'self'";

export const kolynRuntimeHeaders = host => ({
  'Content-Security-Policy': kolynRuntimeCsp(`https://${host} http://${host}`),
  'Permissions-Policy': KOLYN_RUNTIME_PERMISSIONS,
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'no-referrer',
  'Access-Control-Allow-Origin': '*', // module scripts and fonts are CORS fetches from the opaque origin
  'Cross-Origin-Resource-Policy': 'cross-origin',
  'Cache-Control': 'no-cache',
});

/** Header set of the main document in production, so tests exercise the real frame-src rule. */
export const MAIN_APP_CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; "
  + "media-src 'self' blob:; worker-src 'self' blob:; connect-src 'self'; frame-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";

const middleware = options => (request, response, next) => {
  const path = (request.url || '').split('?')[0];
  if (path.startsWith('/kolyn-runtime/')) {
    const host = /^[A-Za-z0-9.\-:[\]]+$/.test(request.headers.host || '') ? request.headers.host : 'localhost';
    for (const [name, value] of Object.entries(kolynRuntimeHeaders(host))) response.setHeader(name, value);
  } else if (options.mainCsp && (path.endsWith('.html') || path === '/')) {
    response.setHeader('Content-Security-Policy', MAIN_APP_CSP);
  }
  next();
};

/** Vite plugin: serves the runtime with its production headers in dev, preview and e2e servers. */
export const kolynRuntimePlugin = (options = {}) => ({
  name: 'kolyn-runtime-headers',
  configureServer(server) { server.middlewares.use(middleware(options)); },
  configurePreviewServer(server) { server.middlewares.use(middleware(options)); },
});
