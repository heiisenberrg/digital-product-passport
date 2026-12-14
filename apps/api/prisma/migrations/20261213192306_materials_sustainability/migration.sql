-- CreateTable
CREATE TABLE "materials" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "product_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "percentage" DECIMAL(5,2) NOT NULL,
    "origin_country_code" CHAR(2),
    "is_recyclable" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL,

    CONSTRAINT "materials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_sustainability" (
    "product_id" UUID NOT NULL,
    "carbon_footprint_kg_co2e" DECIMAL(10,2),
    "water_consumption_liters" DECIMAL(12,2),
    "recycled_content_pct" DECIMAL(5,2),
    "repairability_score" DECIMAL(3,1),
    "is_recyclable" BOOLEAN,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "product_sustainability_pkey" PRIMARY KEY ("product_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "materials_product_id_sort_order_key" ON "materials"("product_id", "sort_order");

-- AddForeignKey
ALTER TABLE "materials" ADD CONSTRAINT "materials_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "materials" ADD CONSTRAINT "materials_origin_country_code_fkey" FOREIGN KEY ("origin_country_code") REFERENCES "countries"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_sustainability" ADD CONSTRAINT "product_sustainability_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Hand-written: CHECK constraints, which schema.prisma can't express.
-- The limits match the API's request schemas (materials.schemas.ts,
-- sustainability.schemas.ts). That materials total at most 100% spans rows,
-- so the API checks it.
ALTER TABLE "materials"
  ADD CONSTRAINT "materials_name_length" CHECK (btrim("name") <> '' AND char_length("name") <= 120),
  ADD CONSTRAINT "materials_percentage_range" CHECK ("percentage" > 0 AND "percentage" <= 100),
  ADD CONSTRAINT "materials_sort_order_not_negative" CHECK ("sort_order" >= 0);

ALTER TABLE "product_sustainability"
  ADD CONSTRAINT "product_sustainability_carbon_not_negative" CHECK ("carbon_footprint_kg_co2e" >= 0),
  ADD CONSTRAINT "product_sustainability_water_not_negative" CHECK ("water_consumption_liters" >= 0),
  ADD CONSTRAINT "product_sustainability_recycled_range" CHECK ("recycled_content_pct" BETWEEN 0 AND 100),
  ADD CONSTRAINT "product_sustainability_repairability_range" CHECK ("repairability_score" BETWEEN 0 AND 10);
