-- CreateEnum
CREATE TYPE "ScriptRunStatus" AS ENUM ('RUNNING', 'SUCCEEDED', 'FAILED', 'SKIPPED');

-- CreateTable
CREATE TABLE "script_runs" (
    "id" UUID NOT NULL,
    "script_name" TEXT NOT NULL,
    "run_key" TEXT NOT NULL,
    "started_at" TIMESTAMPTZ(3) NOT NULL,
    "finished_at" TIMESTAMPTZ(3),
    "status" "ScriptRunStatus" NOT NULL,
    "processed_count" INTEGER NOT NULL DEFAULT 0,
    "failed_count" INTEGER NOT NULL DEFAULT 0,
    "error_summary" TEXT,
    "host" TEXT NOT NULL,
    "metadata" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "script_runs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "script_runs_run_key_key" ON "script_runs"("run_key");

-- CreateIndex
CREATE INDEX "script_runs_script_name_started_at_idx" ON "script_runs"("script_name", "started_at");


ALTER TABLE script_runs ADD CONSTRAINT script_run_counts_nonnegative CHECK (processed_count >= 0 AND failed_count >= 0);
ALTER TABLE script_runs ADD CONSTRAINT script_run_finish CHECK ((status = 'RUNNING' AND finished_at IS NULL) OR (status <> 'RUNNING' AND finished_at IS NOT NULL AND finished_at >= started_at));
