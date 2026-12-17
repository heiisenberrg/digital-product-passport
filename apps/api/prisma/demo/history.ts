import type { PrismaClient } from '../../src/generated/prisma/client.js';

/**
 * Logs what the seed made, so the Audit log, Recent activity and each
 * product's History aren't empty on a fresh database. The seed writes through
 * Prisma, which logs nothing; the app logs each change itself.
 *
 * The entries are the ones the audit log's migration backfilled: each product's
 * creation, by its creator, and each published version, by its publisher, at
 * the time it happened. An entry already in the log is skipped, so the seed can
 * run on every start of the stack. Deletions aren't logged here: the seed never
 * deletes, and the app logs its own.
 */
export async function recordSeededHistory(
  prisma: PrismaClient,
  organizationId: string,
): Promise<void> {
  await prisma.$executeRaw`
    INSERT INTO "audit_logs" ("organization_id", "actor_id", "action", "entity_type", "entity_id", "entity_name", "created_at")
    SELECT p."organization_id", p."created_by", 'PRODUCT_CREATED', 'PRODUCT', p."id", p."name", p."created_at"
    FROM "products" p
    WHERE p."organization_id" = ${organizationId}::uuid
      AND NOT EXISTS (
        SELECT 1 FROM "audit_logs" a
        WHERE a."entity_type" = 'PRODUCT' AND a."entity_id" = p."id"
          AND a."action" = 'PRODUCT_CREATED'
      )`;

  await prisma.$executeRaw`
    INSERT INTO "audit_logs" ("organization_id", "actor_id", "action", "entity_type", "entity_id", "entity_name", "details", "created_at")
    SELECT p."organization_id", v."published_by", 'PASSPORT_PUBLISHED', 'PRODUCT', p."id", p."name",
           jsonb_build_object('version', v."version"), v."published_at"
    FROM "passport_versions" v
    JOIN "passports" pp ON pp."id" = v."passport_id"
    JOIN "products" p ON p."id" = pp."product_id"
    WHERE p."organization_id" = ${organizationId}::uuid
      AND NOT EXISTS (
        SELECT 1 FROM "audit_logs" a
        WHERE a."entity_type" = 'PRODUCT' AND a."entity_id" = p."id"
          AND a."action" = 'PASSPORT_PUBLISHED'
          AND a."details" ->> 'version' = v."version"::text
      )`;
}
