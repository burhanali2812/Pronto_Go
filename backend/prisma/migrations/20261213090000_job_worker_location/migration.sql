-- Live worker tracking (decision 2026-12-13): last position the assigned worker sent while
-- the job is ON_THE_WAY. Additive only; all columns are nullable.

-- AlterTable
ALTER TABLE "jobs" ADD COLUMN     "worker_latitude" DOUBLE PRECISION,
ADD COLUMN     "worker_location_at" TIMESTAMP(3),
ADD COLUMN     "worker_longitude" DOUBLE PRECISION;
