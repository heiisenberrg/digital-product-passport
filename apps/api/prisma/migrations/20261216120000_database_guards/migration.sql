-- Hand-written: unique rules that ignore case, which schema.prisma can't express
-- (an index on lower(...)). The services already refuse "footwear" beside
-- "Footwear", and "nvk-1"/"a-1" beside "NVK-1"/"A-1", but two requests at the
-- same moment can both pass that check before either saves. These indexes hold
-- the rule in the database, and the services turn the clash into the same 409.
-- The case-sensitive indexes schema.prisma declares stay: these imply them.
CREATE UNIQUE INDEX "categories_organization_id_lower_name_key"
    ON "categories" ("organization_id", lower("name"))
    WHERE ("deleted_at" IS NULL);

CREATE UNIQUE INDEX "products_organization_id_lower_sku_serial_number_key"
    ON "products" ("organization_id", lower("sku"), lower("serial_number"))
    WHERE ("deleted_at" IS NULL);

-- Hand-written: TRUNCATE skips the row trigger that keeps audit_logs
-- append-only (see the audit_logs migration), so it gets a statement trigger
-- with the same refusal.
CREATE TRIGGER "audit_logs_no_truncate"
BEFORE TRUNCATE ON "audit_logs"
FOR EACH STATEMENT EXECUTE FUNCTION "audit_logs_append_only"();

-- A correction to 20261213194835_files_product_images: its comment says the
-- upload limits match files/upload-rules.ts, but they live in
-- src/files/uploads.ts. An applied migration isn't edited (its checksum would
-- change), so the note is here.
