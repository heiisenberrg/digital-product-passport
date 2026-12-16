-- CreateEnum
CREATE TYPE "audit_action" AS ENUM ('PRODUCT_CREATED', 'PRODUCT_UPDATED', 'PRODUCT_DELETED', 'PRODUCT_RESTORED', 'MATERIALS_UPDATED', 'SUSTAINABILITY_UPDATED', 'IMAGE_ADDED', 'IMAGE_REPLACED', 'IMAGE_UPDATED', 'IMAGE_REMOVED', 'IMAGES_REORDERED', 'CERTIFICATION_ADDED', 'CERTIFICATION_UPDATED', 'CERTIFICATION_REMOVED', 'DOCUMENT_ADDED', 'DOCUMENT_REPLACED', 'DOCUMENT_UPDATED', 'DOCUMENT_REMOVED', 'PASSPORT_PUBLISHED', 'PASSPORT_UNPUBLISHED', 'USER_CREATED', 'USER_UPDATED', 'PASSWORD_CHANGED', 'CATEGORY_CREATED', 'CATEGORY_RENAMED', 'CATEGORY_ARCHIVED', 'ORGANIZATION_UPDATED', 'LOGO_UPDATED', 'LOGO_REMOVED');

-- CreateEnum
CREATE TYPE "audit_entity_type" AS ENUM ('PRODUCT', 'USER', 'CATEGORY', 'ORGANIZATION');

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "action" "audit_action" NOT NULL,
    "entity_type" "audit_entity_type" NOT NULL,
    "entity_id" UUID NOT NULL,
    "entity_name" TEXT NOT NULL,
    "details" JSONB NOT NULL DEFAULT '{}',
    "changes" JSONB NOT NULL DEFAULT '[]',
    "request_id" VARCHAR(100),
    "ip_address" INET,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "audit_logs_organization_id_created_at_idx" ON "audit_logs"("organization_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_created_at_idx" ON "audit_logs"("entity_type", "entity_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "audit_logs_actor_id_idx" ON "audit_logs"("actor_id");

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Hand-written: CHECK constraints, which schema.prisma can't express.
ALTER TABLE "audit_logs"
  ADD CONSTRAINT "audit_logs_details_object" CHECK (jsonb_typeof("details") = 'object'),
  ADD CONSTRAINT "audit_logs_changes_array" CHECK (jsonb_typeof("changes") = 'array');

-- Hand-written: what the database already knew before the log existed, so the
-- log doesn't start empty. These entries have no request id or address, and
-- name the product as it is called now.
INSERT INTO "audit_logs" ("organization_id", "actor_id", "action", "entity_type", "entity_id", "entity_name", "created_at")
SELECT "organization_id", "created_by", 'PRODUCT_CREATED', 'PRODUCT', "id", "name", "created_at"
FROM "products";

INSERT INTO "audit_logs" ("organization_id", "actor_id", "action", "entity_type", "entity_id", "entity_name", "details", "created_at")
SELECT p."organization_id", v."published_by", 'PASSPORT_PUBLISHED', 'PRODUCT', p."id", p."name",
       jsonb_build_object('version', v."version"), v."published_at"
FROM "passport_versions" v
JOIN "passports" pp ON pp."id" = v."passport_id"
JOIN "products" p ON p."id" = pp."product_id";

-- Nothing edits a deleted product, so its last editor is who deleted it.
INSERT INTO "audit_logs" ("organization_id", "actor_id", "action", "entity_type", "entity_id", "entity_name", "created_at")
SELECT "organization_id", "updated_by", 'PRODUCT_DELETED', 'PRODUCT', "id", "name", "deleted_at"
FROM "products"
WHERE "deleted_at" IS NOT NULL;

-- Hand-written: the log is append-only. Changing or deleting an entry fails,
-- whoever tries.
CREATE FUNCTION "audit_logs_append_only"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only: entries are never changed or deleted';
END;
$$;

CREATE TRIGGER "audit_logs_append_only"
BEFORE UPDATE OR DELETE ON "audit_logs"
FOR EACH ROW EXECUTE FUNCTION "audit_logs_append_only"();
