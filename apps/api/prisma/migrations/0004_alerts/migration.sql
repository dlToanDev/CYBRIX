-- CreateEnum
CREATE TYPE "AlertCategory" AS ENUM ('SECURITY', 'OPERATIONAL');

-- CreateEnum
CREATE TYPE "AlertStatus" AS ENUM ('OPEN', 'INVESTIGATING', 'RESOLVED', 'FALSE_POSITIVE');

-- CreateTable
CREATE TABLE "anomaly_results" (
    "id" UUID NOT NULL,
    "candidate_key" TEXT NOT NULL,
    "rule_id" TEXT NOT NULL,
    "rule_version" TEXT NOT NULL,
    "group_key" TEXT NOT NULL,
    "window_start" TIMESTAMPTZ(3) NOT NULL,
    "window_end" TIMESTAMPTZ(3) NOT NULL,
    "source_event_ids" TEXT[],
    "score" DOUBLE PRECISION,
    "severity" "Severity" NOT NULL,
    "summary" TEXT NOT NULL,
    "producer" "EventSource" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "anomaly_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "security_alerts" (
    "id" UUID NOT NULL,
    "alert_key" TEXT NOT NULL,
    "category" "AlertCategory" NOT NULL,
    "type" TEXT NOT NULL,
    "severity" "Severity" NOT NULL,
    "status" "AlertStatus" NOT NULL DEFAULT 'OPEN',
    "anomaly_id" UUID,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "evidence" JSONB NOT NULL,
    "assigned_to" TEXT,
    "resolution_note" TEXT,
    "resolved_by" TEXT,
    "resolved_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "security_alerts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alert_status_history" (
    "id" UUID NOT NULL,
    "alert_id" UUID NOT NULL,
    "from_status" "AlertStatus",
    "to_status" "AlertStatus" NOT NULL,
    "actor_id" TEXT NOT NULL,
    "note" TEXT,
    "at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "alert_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "anomaly_results_candidate_key_key" ON "anomaly_results"("candidate_key");

-- CreateIndex
CREATE UNIQUE INDEX "security_alerts_alert_key_key" ON "security_alerts"("alert_key");

-- CreateIndex
CREATE INDEX "security_alerts_status_created_at_idx" ON "security_alerts"("status", "created_at");

-- AddForeignKey
ALTER TABLE "security_alerts" ADD CONSTRAINT "security_alerts_anomaly_id_fkey" FOREIGN KEY ("anomaly_id") REFERENCES "anomaly_results"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert_status_history" ADD CONSTRAINT "alert_status_history_alert_id_fkey" FOREIGN KEY ("alert_id") REFERENCES "security_alerts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


CREATE TRIGGER alert_status_history_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON alert_status_history FOR EACH STATEMENT EXECUTE FUNCTION forbid_mutation();
