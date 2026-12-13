-- Penalties, job cancellation by the business/worker, and customer reports (decision 2026-12-13).
-- Additive only: new enums, tables and nullable columns.

-- CreateEnum
CREATE TYPE "JobCancelReason" AS ENUM ('WORKER_UNAVAILABLE', 'CANNOT_REACH_CUSTOMER', 'NOT_OUR_SERVICE', 'OTHER');

-- CreateEnum
CREATE TYPE "PenaltyReason" AS ENUM ('CANCELLATION', 'REPEATED_CANCELLATION', 'MISUSE', 'POLICY_VIOLATION', 'OTHER');

-- CreateEnum
CREATE TYPE "PenaltyStatus" AS ENUM ('UNPAID', 'PAID', 'WAIVED');

-- CreateEnum
CREATE TYPE "ReportReason" AS ENUM ('NO_SHOW', 'RUDE_BEHAVIOUR', 'OVERCHARGING', 'POOR_WORK', 'SAFETY', 'OTHER');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('OPEN', 'RESOLVED', 'DISMISSED');

-- AlterTable
ALTER TABLE "jobs" ADD COLUMN     "cancel_note" VARCHAR(300),
ADD COLUMN     "cancel_reason" "JobCancelReason",
ADD COLUMN     "cancelled_at" TIMESTAMP(3),
ADD COLUMN     "cancelled_by_id" UUID;

-- AlterTable
ALTER TABLE "provider_profiles" ADD COLUMN     "suspended_until" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "job_reports" (
    "id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "provider_id" UUID NOT NULL,
    "reason" "ReportReason" NOT NULL,
    "note" VARCHAR(500),
    "status" "ReportStatus" NOT NULL DEFAULT 'OPEN',
    "resolved_at" TIMESTAMP(3),
    "resolved_by_id" UUID,
    "resolution_note" VARCHAR(500),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "penalties" (
    "id" UUID NOT NULL,
    "provider_id" UUID NOT NULL,
    "job_id" UUID,
    "report_id" UUID,
    "reason" "PenaltyReason" NOT NULL,
    "amount" INTEGER NOT NULL,
    "note" VARCHAR(500),
    "status" "PenaltyStatus" NOT NULL DEFAULT 'UNPAID',
    "issued_by_id" UUID,
    "resolved_at" TIMESTAMP(3),
    "resolved_by_id" UUID,
    "resolution_note" VARCHAR(300),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "penalties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "penalty_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "cancellation_fee" INTEGER NOT NULL,
    "repeat_count" INTEGER NOT NULL,
    "repeat_window_days" INTEGER NOT NULL,
    "repeat_fee" INTEGER NOT NULL,
    "suspension_days" INTEGER NOT NULL,
    "dues_limit" INTEGER NOT NULL,
    "updated_by_id" UUID,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "penalty_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "job_reports_job_id_key" ON "job_reports"("job_id");

-- CreateIndex
CREATE INDEX "job_reports_status_created_at_idx" ON "job_reports"("status", "created_at");

-- CreateIndex
CREATE INDEX "job_reports_provider_id_idx" ON "job_reports"("provider_id");

-- CreateIndex
CREATE INDEX "penalties_provider_id_status_idx" ON "penalties"("provider_id", "status");

-- CreateIndex
CREATE INDEX "penalties_status_created_at_idx" ON "penalties"("status", "created_at");

-- CreateIndex
CREATE INDEX "penalties_job_id_idx" ON "penalties"("job_id");

-- AddForeignKey
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_cancelled_by_id_fkey" FOREIGN KEY ("cancelled_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_reports" ADD CONSTRAINT "job_reports_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_reports" ADD CONSTRAINT "job_reports_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_reports" ADD CONSTRAINT "job_reports_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "provider_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_reports" ADD CONSTRAINT "job_reports_resolved_by_id_fkey" FOREIGN KEY ("resolved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penalties" ADD CONSTRAINT "penalties_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "provider_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penalties" ADD CONSTRAINT "penalties_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penalties" ADD CONSTRAINT "penalties_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "job_reports"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penalties" ADD CONSTRAINT "penalties_issued_by_id_fkey" FOREIGN KEY ("issued_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penalties" ADD CONSTRAINT "penalties_resolved_by_id_fkey" FOREIGN KEY ("resolved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Supabase: block PostgREST access like every other table.
ALTER TABLE "job_reports" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "penalties" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "penalty_settings" ENABLE ROW LEVEL SECURITY;
