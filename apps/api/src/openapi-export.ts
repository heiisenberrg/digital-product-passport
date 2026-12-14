import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { buildOpenApiDocument } from './common/openapi/openapi.js';

/**
 * Writes the OpenAPI document to docs/openapi.json (or the path given as the first
 * argument): `pnpm --filter api openapi:export`.
 *
 * The file is committed. It is a brief deliverable, and the web app generates its
 * typed API client from it, so a change to the API shows up as a diff in review.
 * The app is created but never started (no `listen`, no `init`), so this needs no
 * database and opens no port.
 */
async function main(): Promise<void> {
  const target = resolve(
    process.cwd(),
    process.argv[2] ?? '../../docs/openapi.json',
  );
  const app = await NestFactory.create(AppModule, { logger: false });
  try {
    const document = buildOpenApiDocument(app);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, `${JSON.stringify(document, null, 2)}\n`);
    console.log(`OpenAPI document written to ${target}`);
  } finally {
    await app.close();
  }
}

await main();
