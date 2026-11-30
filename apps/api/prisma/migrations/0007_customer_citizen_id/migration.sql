ALTER TABLE "customers" ADD COLUMN "citizen_id" VARCHAR(12);
ALTER TABLE "customers" ADD CONSTRAINT "customers_citizen_id_format"
  CHECK ("citizen_id" IS NULL OR "citizen_id" ~ '^[0-9]{12}$');
CREATE UNIQUE INDEX "customers_citizen_id_key" ON "customers"("citizen_id");
