import type { INestApplication } from '@nestjs/common';
import {
  DocumentBuilder,
  type OpenAPIObject,
  SwaggerModule,
} from '@nestjs/swagger';

/**
 * The OpenAPI (Swagger) description of the API, built from the controllers'
 * decorators and Zod schemas: the request schemas that validate input are the
 * same ones that document it, so the docs can't drift from the code.
 *
 * Served at /docs (UI) and /docs-json; exported to docs/openapi.json by
 * `pnpm --filter api openapi:export`, which the web app generates its typed client from.
 */
export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Digital Product Passport API')
    .setDescription(
      [
        'Back-office and public API of the Digital Product Passport platform.',
        '',
        'Errors are RFC 9457 error responses (`application/problem+json`).',
      ].join('\n'),
    )
    .setVersion('1.0.0')
    // Swagger UI: paste the accessToken from POST /auth/login into "Authorize".
    .addBearerAuth()
    // What the web app uses: the httpOnly cookie POST /auth/login sets.
    .addCookieAuth('access_token')
    .build();

  return SwaggerModule.createDocument(app, config, {
    operationIdFactory: (controllerKey, methodKey) =>
      `${controllerKey.replace(/Controller$/, '')}_${methodKey}`,
  });
}

export function setupSwaggerUi(
  app: INestApplication,
  document: OpenAPIObject,
): void {
  // A token pasted into "Authorize" is forgotten on reload: kept, it would sit
  // in localStorage on the web app's origin (the docs are also at /api/docs),
  // where any script on a page could read it.
  SwaggerModule.setup('docs', app, document, {
    customSiteTitle: 'DPP API docs',
  });
}
