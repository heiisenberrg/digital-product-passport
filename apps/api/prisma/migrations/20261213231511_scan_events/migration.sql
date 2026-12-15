-- CreateEnum
CREATE TYPE "scan_source" AS ENUM ('QR', 'DIRECT');

-- CreateEnum
CREATE TYPE "device_type" AS ENUM ('DESKTOP', 'MOBILE', 'TABLET', 'OTHER');

-- CreateTable
CREATE TABLE "scan_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "passport_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "source" "scan_source" NOT NULL,
    "occurred_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip_address" INET,
    "user_agent" VARCHAR(512),
    "browser" VARCHAR(64),
    "browser_version" VARCHAR(32),
    "os" VARCHAR(64),
    "os_version" VARCHAR(32),
    "device_type" "device_type",
    "language" VARCHAR(35),
    "country_code" CHAR(2),

    CONSTRAINT "scan_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "scan_events_passport_id_occurred_at_idx" ON "scan_events"("passport_id", "occurred_at" DESC);

-- CreateIndex
CREATE INDEX "scan_events_organization_id_occurred_at_idx" ON "scan_events"("organization_id", "occurred_at" DESC);

-- CreateIndex
CREATE INDEX "scan_events_country_code_idx" ON "scan_events"("country_code");

-- AddForeignKey
ALTER TABLE "scan_events" ADD CONSTRAINT "scan_events_passport_id_fkey" FOREIGN KEY ("passport_id") REFERENCES "passports"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scan_events" ADD CONSTRAINT "scan_events_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scan_events" ADD CONSTRAINT "scan_events_country_code_fkey" FOREIGN KEY ("country_code") REFERENCES "countries"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Hand-written: a CHECK, which schema.prisma can't express.
-- The language is a tag the API normalized: "it-IT", "en", "de-AT".
ALTER TABLE "scan_events"
  ADD CONSTRAINT "scan_events_language_tag" CHECK ("language" ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$');
