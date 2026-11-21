-- CreateEnum
CREATE TYPE "MaintenanceStatus" AS ENUM ('NORMAL', 'MAINTENANCE');

-- CreateEnum
CREATE TYPE "GamingSessionStatus" AS ENUM ('ACTIVE', 'PAUSED', 'ENDED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'CONFIRMED', 'FAILED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('WALLET', 'CASH', 'DEFERRED');

-- CreateEnum
CREATE TYPE "WalletTransactionType" AS ENUM ('TOP_UP', 'SESSION_CHARGE', 'REFUND', 'ADJUSTMENT');

-- CreateTable
CREATE TABLE "zones" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "zones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stations" (
    "id" UUID NOT NULL,
    "zone_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "maintenance_status" "MaintenanceStatus" NOT NULL DEFAULT 'NORMAL',
    "maintenance_reason" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "stations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seats" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "zone_id" UUID NOT NULL,
    "station_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "seats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pricing_rules" (
    "id" UUID NOT NULL,
    "zone_id" UUID NOT NULL,
    "price_per_hour_vnd" INTEGER NOT NULL,
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "ends_at" TIMESTAMPTZ(3),
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pricing_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customers" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "display_name" TEXT NOT NULL,
    "phone" TEXT,
    "is_simulated" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wallet_accounts" (
    "id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "balance_vnd" BIGINT NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "wallet_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wallet_transactions" (
    "id" UUID NOT NULL,
    "wallet_id" UUID NOT NULL,
    "type" "WalletTransactionType" NOT NULL,
    "amount_vnd" BIGINT NOT NULL,
    "balance_after_vnd" BIGINT NOT NULL,
    "reference_type" TEXT NOT NULL,
    "reference_id" TEXT NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "request_hash" CHAR(64),
    "actor_id" TEXT NOT NULL,
    "payment_method" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wallet_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gaming_sessions" (
    "id" UUID NOT NULL,
    "station_id" UUID NOT NULL,
    "customer_id" UUID,
    "status" "GamingSessionStatus" NOT NULL,
    "started_at" TIMESTAMPTZ(3) NOT NULL,
    "ended_at" TIMESTAMPTZ(3),
    "paused_at" TIMESTAMPTZ(3),
    "total_paused_seconds" INTEGER NOT NULL DEFAULT 0,
    "price_snapshot_vnd" INTEGER NOT NULL,
    "pricing_rule_id" UUID NOT NULL,
    "active_seconds" INTEGER,
    "total_amount_vnd" BIGINT,
    "payment_status" "PaymentStatus",
    "opened_by" TEXT NOT NULL,
    "closed_by" TEXT,
    "end_idempotency_key" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gaming_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" UUID NOT NULL,
    "session_id" UUID,
    "customer_id" UUID,
    "method" "PaymentMethod" NOT NULL,
    "amount_vnd" BIGINT NOT NULL,
    "status" "PaymentStatus" NOT NULL,
    "confirmed_by" TEXT,
    "confirmed_at" TIMESTAMPTZ(3),
    "is_simulated" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "idempotency_records" (
    "scope" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "request_hash" CHAR(64) NOT NULL,
    "response_status" INTEGER NOT NULL,
    "response_body" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "idempotency_records_pkey" PRIMARY KEY ("scope","key")
);

-- CreateIndex
CREATE UNIQUE INDEX "zones_code_key" ON "zones"("code");

-- CreateIndex
CREATE UNIQUE INDEX "stations_code_key" ON "stations"("code");

-- CreateIndex
CREATE INDEX "stations_zone_id_position_idx" ON "stations"("zone_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "seats_code_key" ON "seats"("code");

-- CreateIndex
CREATE UNIQUE INDEX "seats_station_id_key" ON "seats"("station_id");

-- CreateIndex
CREATE INDEX "pricing_rules_zone_id_starts_at_idx" ON "pricing_rules"("zone_id", "starts_at");

-- CreateIndex
CREATE UNIQUE INDEX "customers_user_id_key" ON "customers"("user_id");

-- CreateIndex
CREATE INDEX "customers_display_name_idx" ON "customers"("display_name");

-- CreateIndex
CREATE UNIQUE INDEX "wallet_accounts_customer_id_key" ON "wallet_accounts"("customer_id");

-- CreateIndex
CREATE UNIQUE INDEX "wallet_transactions_idempotency_key_key" ON "wallet_transactions"("idempotency_key");

-- CreateIndex
CREATE INDEX "wallet_transactions_wallet_id_created_at_idx" ON "wallet_transactions"("wallet_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "gaming_sessions_end_idempotency_key_key" ON "gaming_sessions"("end_idempotency_key");

-- CreateIndex
CREATE INDEX "gaming_sessions_status_started_at_idx" ON "gaming_sessions"("status", "started_at");

-- CreateIndex
CREATE INDEX "gaming_sessions_customer_id_started_at_idx" ON "gaming_sessions"("customer_id", "started_at");

-- CreateIndex
CREATE INDEX "payments_status_confirmed_at_idx" ON "payments"("status", "confirmed_at");

-- AddForeignKey
ALTER TABLE "stations" ADD CONSTRAINT "stations_zone_id_fkey" FOREIGN KEY ("zone_id") REFERENCES "zones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seats" ADD CONSTRAINT "seats_zone_id_fkey" FOREIGN KEY ("zone_id") REFERENCES "zones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seats" ADD CONSTRAINT "seats_station_id_fkey" FOREIGN KEY ("station_id") REFERENCES "stations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pricing_rules" ADD CONSTRAINT "pricing_rules_zone_id_fkey" FOREIGN KEY ("zone_id") REFERENCES "zones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customers" ADD CONSTRAINT "customers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wallet_accounts" ADD CONSTRAINT "wallet_accounts_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wallet_transactions" ADD CONSTRAINT "wallet_transactions_wallet_id_fkey" FOREIGN KEY ("wallet_id") REFERENCES "wallet_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gaming_sessions" ADD CONSTRAINT "gaming_sessions_station_id_fkey" FOREIGN KEY ("station_id") REFERENCES "stations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gaming_sessions" ADD CONSTRAINT "gaming_sessions_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gaming_sessions" ADD CONSTRAINT "gaming_sessions_pricing_rule_id_fkey" FOREIGN KEY ("pricing_rule_id") REFERENCES "pricing_rules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "gaming_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- ===== Ràng buộc viết tay (Prisma không biểu diễn được) =====
-- btree_gist đặt ở schema public để việc xóa schema test không kéo theo extension
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA public;

-- Mỗi máy tối đa 1 phiên đang mở
CREATE UNIQUE INDEX "uq_open_session_per_station" ON "gaming_sessions"("station_id") WHERE "status" IN ('ACTIVE', 'PAUSED');

ALTER TABLE "pricing_rules"
  ADD CONSTRAINT "pricing_rules_price_range" CHECK ("price_per_hour_vnd" > 0 AND "price_per_hour_vnd" <= 1000000),
  ADD CONSTRAINT "pricing_rules_window_valid" CHECK ("ends_at" IS NULL OR "ends_at" > "starts_at"),
  ADD CONSTRAINT "pricing_rules_no_overlap" EXCLUDE USING gist (
    "zone_id" WITH =,
    tstzrange("starts_at", COALESCE("ends_at", 'infinity'::timestamptz), '[)') WITH &&
  );

ALTER TABLE "wallet_accounts" ADD CONSTRAINT "wallet_accounts_balance_nonnegative" CHECK ("balance_vnd" >= 0);

ALTER TABLE "wallet_transactions"
  ADD CONSTRAINT "wallet_transactions_amount_nonzero" CHECK ("amount_vnd" <> 0),
  ADD CONSTRAINT "wallet_transactions_balance_after_nonnegative" CHECK ("balance_after_vnd" >= 0);

ALTER TABLE "gaming_sessions"
  ADD CONSTRAINT "gaming_sessions_paused_nonnegative" CHECK ("total_paused_seconds" >= 0),
  ADD CONSTRAINT "gaming_sessions_price_positive" CHECK ("price_snapshot_vnd" > 0),
  ADD CONSTRAINT "gaming_sessions_amount_nonnegative" CHECK ("total_amount_vnd" IS NULL OR "total_amount_vnd" >= 0),
  ADD CONSTRAINT "gaming_sessions_ended_consistent" CHECK (("status" IN ('ENDED', 'CANCELLED')) = ("ended_at" IS NOT NULL));

ALTER TABLE "payments" ADD CONSTRAINT "payments_amount_positive" CHECK ("amount_vnd" > 0);

-- Sổ cái ví append-only
CREATE TRIGGER "wallet_transactions_append_only"
  BEFORE UPDATE OR DELETE OR TRUNCATE ON "wallet_transactions"
  FOR EACH STATEMENT EXECUTE FUNCTION forbid_mutation();
