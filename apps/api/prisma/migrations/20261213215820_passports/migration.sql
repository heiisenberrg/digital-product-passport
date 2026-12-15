-- CreateEnum
CREATE TYPE "passport_status" AS ENUM ('ACTIVE', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "withdrawal_reason" AS ENUM ('PRODUCT_DELETED', 'UNPUBLISHED');

-- CreateTable
CREATE TABLE "passports" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "public_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "status" "passport_status" NOT NULL DEFAULT 'ACTIVE',
    "withdrawn_at" TIMESTAMPTZ(6),
    "withdrawal_reason" "withdrawal_reason",
    "current_version_id" UUID,
    "first_published_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "passports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "passport_versions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "passport_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "snapshot" JSONB NOT NULL,
    "content_hash" CHAR(64) NOT NULL,
    "published_by" UUID NOT NULL,
    "published_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "passport_versions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "passports_product_id_key" ON "passports"("product_id");

-- CreateIndex
CREATE UNIQUE INDEX "passports_public_id_key" ON "passports"("public_id");

-- CreateIndex
CREATE UNIQUE INDEX "passports_current_version_id_key" ON "passports"("current_version_id");

-- CreateIndex
CREATE INDEX "passports_organization_id_status_idx" ON "passports"("organization_id", "status");

-- CreateIndex
CREATE INDEX "passport_versions_published_by_idx" ON "passport_versions"("published_by");

-- CreateIndex
CREATE UNIQUE INDEX "passport_versions_passport_id_version_key" ON "passport_versions"("passport_id", "version");

-- AddForeignKey
ALTER TABLE "passports" ADD CONSTRAINT "passports_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "passports" ADD CONSTRAINT "passports_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "passports" ADD CONSTRAINT "passports_current_version_id_fkey" FOREIGN KEY ("current_version_id") REFERENCES "passport_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "passport_versions" ADD CONSTRAINT "passport_versions_passport_id_fkey" FOREIGN KEY ("passport_id") REFERENCES "passports"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "passport_versions" ADD CONSTRAINT "passport_versions_published_by_fkey" FOREIGN KEY ("published_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Hand-written: CHECK constraints, which schema.prisma can't express.
-- A withdrawn passport says when and why; an active one says neither.
ALTER TABLE "passports"
  ADD CONSTRAINT "passports_withdrawal" CHECK (
    ("status" = 'WITHDRAWN') = ("withdrawn_at" IS NOT NULL)
    AND ("withdrawn_at" IS NULL) = ("withdrawal_reason" IS NULL)
  );

ALTER TABLE "passport_versions"
  ADD CONSTRAINT "passport_versions_version_positive" CHECK ("version" >= 1),
  ADD CONSTRAINT "passport_versions_content_hash_hex" CHECK ("content_hash" ~ '^[0-9a-f]{64}$'),
  ADD CONSTRAINT "passport_versions_snapshot_object" CHECK (jsonb_typeof("snapshot") = 'object');
