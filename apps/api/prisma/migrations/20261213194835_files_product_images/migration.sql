-- CreateEnum
CREATE TYPE "image_kind" AS ENUM ('COVER', 'GALLERY');

-- CreateTable
CREATE TABLE "files" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "storage_key" TEXT NOT NULL,
    "original_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "sha256" CHAR(64) NOT NULL,
    "uploaded_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_images" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "product_id" UUID NOT NULL,
    "file_id" UUID NOT NULL,
    "kind" "image_kind" NOT NULL,
    "alt_text" TEXT,
    "sort_order" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_images_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "files_storage_key_key" ON "files"("storage_key");

-- CreateIndex
CREATE INDEX "files_organization_id_idx" ON "files"("organization_id");

-- CreateIndex
CREATE INDEX "product_images_file_id_idx" ON "product_images"("file_id");

-- CreateIndex
CREATE UNIQUE INDEX "product_images_one_cover" ON "product_images"("product_id") WHERE ("kind" = 'COVER');

-- CreateIndex
CREATE UNIQUE INDEX "product_images_product_id_sort_order_key" ON "product_images"("product_id", "sort_order");

-- AddForeignKey
ALTER TABLE "files" ADD CONSTRAINT "files_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "files" ADD CONSTRAINT "files_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_images" ADD CONSTRAINT "product_images_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_images" ADD CONSTRAINT "product_images_file_id_fkey" FOREIGN KEY ("file_id") REFERENCES "files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Hand-written: CHECK constraints, which schema.prisma can't express.
-- The limits match the API (files/upload-rules.ts, images.schemas.ts). Only
-- images can be stored for now: no SVG or HTML can ever land here, whatever
-- the API does. The certifications and documents slices widen these for PDFs.
ALTER TABLE "files"
  ADD CONSTRAINT "files_mime_type_allowed" CHECK ("mime_type" IN ('image/jpeg', 'image/png', 'image/webp')),
  ADD CONSTRAINT "files_size_range" CHECK ("size_bytes" > 0 AND "size_bytes" <= 5242880),
  ADD CONSTRAINT "files_sha256_hex" CHECK ("sha256" ~ '^[0-9a-f]{64}$'),
  ADD CONSTRAINT "files_original_name_length" CHECK (btrim("original_name") <> '' AND char_length("original_name") <= 255);

ALTER TABLE "product_images"
  ADD CONSTRAINT "product_images_alt_text_length" CHECK (btrim("alt_text") <> '' AND char_length("alt_text") <= 200),
  ADD CONSTRAINT "product_images_sort_order_not_negative" CHECK ("sort_order" >= 0),
  ADD CONSTRAINT "product_images_gallery_has_position" CHECK (("kind" = 'COVER') = ("sort_order" IS NULL));
