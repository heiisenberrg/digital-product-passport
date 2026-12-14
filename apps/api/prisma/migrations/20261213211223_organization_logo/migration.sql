-- AlterTable
ALTER TABLE "organizations" ADD COLUMN     "logo_file_id" UUID;

-- CreateIndex
CREATE INDEX "organizations_logo_file_id_idx" ON "organizations"("logo_file_id");

-- AddForeignKey
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_logo_file_id_fkey" FOREIGN KEY ("logo_file_id") REFERENCES "files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Hand-written: CHECK constraints, which schema.prisma can't express. The
-- limits match the API (organization.schemas.ts). A time zone is an IANA name
-- ("Europe/Rome", "UTC"), never an offset: Postgres reads "+05:00" with the
-- POSIX sign, five hours the wrong way.
ALTER TABLE "organizations"
  ADD CONSTRAINT "organizations_name_length" CHECK (char_length("name") <= 120),
  ADD CONSTRAINT "organizations_website_format" CHECK ("website" ~ '^https?://\S+$' AND char_length("website") <= 255),
  ADD CONSTRAINT "organizations_timezone_format" CHECK ("timezone" ~ '^[A-Za-z_]+(/[A-Za-z0-9_+-]+)*$');
