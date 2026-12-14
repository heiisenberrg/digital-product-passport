import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import {
  buildOpenApiDocument,
  setupSwaggerUi,
} from './common/openapi/openapi.js';
import type { Env } from './config/env.schema.js';

async function bootstrap(): Promise<void> {
  // bufferLogs: hold startup logs until the pino logger is ready, so every line is JSON.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
  });
  const logger = app.get(Logger);
  app.useLogger(logger);

  configureApp(app);
  setupSwaggerUi(app, buildOpenApiDocument(app));

  const config = app.get<ConfigService<Env, true>>(ConfigService);
  const port = config.get('PORT', { infer: true });
  await app.listen(port);
  logger.log(
    `API listening on http://localhost:${port} (docs at /docs)`,
    'Bootstrap',
  );
}

await bootstrap();
