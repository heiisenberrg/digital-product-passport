-- Search for the products list (GET /products?q=).

-- Trigram matching (similarity and fast ILIKE '%…%'). A trusted extension: the
-- database owner can create it.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- AlterTable
-- Hand-written: schema.prisma can't declare a generated column (it lists the
-- column as Unsupported("tsvector")). PostgreSQL keeps it up to date on every
-- insert and update. Name, SKU and serial number use the 'simple' configuration
-- (no stemming, so codes stay whole) at weight A; the description uses English
-- stemming at weight B.
ALTER TABLE "products" ADD COLUMN "search_vector" tsvector
    GENERATED ALWAYS AS (
        setweight(
            to_tsvector('simple'::regconfig, "name" || ' ' || "sku" || ' ' || "serial_number"),
            'A'
        ) ||
        setweight(to_tsvector('english'::regconfig, coalesce("description", '')), 'B')
    ) STORED;

-- CreateIndex
CREATE INDEX "products_search_vector_idx" ON "products" USING GIN ("search_vector");

-- CreateIndex
CREATE INDEX "products_name_trgm_idx" ON "products" USING GIN ("name" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "products_sku_trgm_idx" ON "products" USING GIN ("sku" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "products_serial_number_trgm_idx" ON "products" USING GIN ("serial_number" gin_trgm_ops);
