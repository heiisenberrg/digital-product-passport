-- CreateTable
CREATE TABLE "certifications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "product_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "issuing_authority" TEXT NOT NULL,
    "issue_date" DATE NOT NULL,
    "expiry_date" DATE,
    "file_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "certifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "certifications_product_id_idx" ON "certifications"("product_id");

-- CreateIndex
CREATE INDEX "certifications_file_id_idx" ON "certifications"("file_id");

-- AddForeignKey
ALTER TABLE "certifications" ADD CONSTRAINT "certifications_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certifications" ADD CONSTRAINT "certifications_file_id_fkey" FOREIGN KEY ("file_id") REFERENCES "files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Hand-written: CHECK constraints, which schema.prisma can't express. The
-- limits match the API (files/uploads.ts, certifications.schemas.ts).
ALTER TABLE "certifications"
  ADD CONSTRAINT "certifications_name_length" CHECK (btrim("name") <> '' AND char_length("name") <= 200),
  ADD CONSTRAINT "certifications_issuing_authority_length" CHECK (btrim("issuing_authority") <> '' AND char_length("issuing_authority") <= 200),
  ADD CONSTRAINT "certifications_expiry_after_issue" CHECK ("expiry_date" > "issue_date");

-- Files may now be PDFs too (certificates; the documents slice uses them as
-- well), up to 20 MB. Images keep their 5 MB limit.
ALTER TABLE "files"
  DROP CONSTRAINT "files_mime_type_allowed",
  DROP CONSTRAINT "files_size_range",
  ADD CONSTRAINT "files_mime_type_allowed" CHECK ("mime_type" IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  ADD CONSTRAINT "files_size_range" CHECK (
    "size_bytes" > 0
    AND "size_bytes" <= CASE WHEN "mime_type" = 'application/pdf' THEN 20971520 ELSE 5242880 END
  );
