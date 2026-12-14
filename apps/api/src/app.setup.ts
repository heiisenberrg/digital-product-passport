import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Env } from './config/env.schema.js';

/**
 * HTTP-level settings that can't live in a module. Shared by main.ts and the e2e
 * tests, so the tests exercise the same app the server runs.
 */
export function configureApp(app: NestExpressApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  const appOrigin = new URL(config.get('APP_ORIGIN', { infer: true }));
  const servedOverHttps = appOrigin.protocol === 'https:';

  // Which proxies to believe about the client's address (X-Forwarded-For), so
  // `req.ip` is the browser and not the web app's /api rewrite. Rate limits use it.
  app.set(
    'trust proxy',
    parseTrustProxy(config.get('TRUST_PROXY', { infer: true })),
  );

  // Security response headers with helmet's defaults (CSP, nosniff, frame-ancestors …),
  // and no `X-Powered-By`. Built into Nest 12.6. Two defaults only make sense over
  // https, so they stay off for http://localhost: HSTS, and the CSP directive that
  // makes the browser fetch every asset over https (it would break Swagger UI locally).
  app.useSecurityHeaders({
    strictTransportSecurity: servedOverHttps,
    contentSecurityPolicy: servedOverHttps
      ? true
      : { directives: { upgradeInsecureRequests: null } },
  });

  // CSRF: a request that changes data (POST, PATCH, PUT, DELETE) is refused when the
  // browser says it comes from another site. Uses the browser's Sec-Fetch-Site and
  // Origin headers, so there is no CSRF token to manage. Requests without those headers
  // (curl, the Next.js server) are not browsers and pass. The web app's origin is
  // trusted explicitly, in case a proxy in between changes the Host header.
  app.enableCsrfProtection({
    trustedOrigins: [appOrigin.origin],
  });

  // On Ctrl+C or `docker stop`, run onModuleDestroy hooks (e.g. close DB connections).
  app.enableShutdownHooks();
}

/** Express "trust proxy": `true`/`false`, a hop count, or addresses and presets ("loopback"). */
function parseTrustProxy(value: string): boolean | number | string {
  if (value === 'true') return true;
  if (value === 'false') return false;
  if (/^\d+$/.test(value)) return Number(value);
  return value;
}
