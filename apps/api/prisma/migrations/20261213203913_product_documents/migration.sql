-- CreateEnum
CREATE TYPE "document_kind" AS ENUM ('USER_MANUAL', 'WARRANTY', 'TECHNICAL_DATASHEET');

-- CreateTable
CREATE TABLE "product_documents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "product_id" UUID NOT NULL,
    "kind" "document_kind" NOT NULL,
    "title" TEXT NOT NULL,
    "file_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "product_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "product_documents_file_id_idx" ON "product_documents"("file_id");

-- CreateIndex
CREATE UNIQUE INDEX "product_documents_product_id_kind_key" ON "product_documents"("product_id", "kind");

-- AddForeignKey
ALTER TABLE "product_documents" ADD CONSTRAINT "product_documents_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_documents" ADD CONSTRAINT "product_documents_file_id_fkey" FOREIGN KEY ("file_id") REFERENCES "files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Hand-written: CHECK constraints, which schema.prisma can't express. The
-- limit matches the API (documents.schemas.ts).
ALTER TABLE "product_documents"
  ADD CONSTRAINT "product_documents_title_length" CHECK (btrim("title") <> '' AND char_length("title") <= 120);
