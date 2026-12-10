-- CreateEnum
CREATE TYPE "OfferPriceType" AS ENUM ('FIXED', 'ESTIMATE');

-- CreateEnum
CREATE TYPE "PriceRevisionStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterEnum
ALTER TYPE "JobStatus" ADD VALUE 'INSPECTION_ONLY';

-- AlterTable
ALTER TABLE "jobs" ADD COLUMN     "agreed_price" INTEGER,
ADD COLUMN     "amount_paid" INTEGER,
ADD COLUMN     "completed_at" TIMESTAMP(3),
ADD COLUMN     "confirmed_at" TIMESTAMP(3),
ADD COLUMN     "inspection_fee" INTEGER,
ADD COLUMN     "inspection_findings" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "inspection_note" VARCHAR(500),
ADD COLUMN     "paid_at" TIMESTAMP(3),
ADD COLUMN     "price_type" "OfferPriceType" NOT NULL DEFAULT 'FIXED';

-- AlterTable
ALTER TABLE "provider_offers" ADD COLUMN     "inspection_fee" INTEGER,
ADD COLUMN     "price_type" "OfferPriceType" NOT NULL DEFAULT 'FIXED';

-- CreateTable
CREATE TABLE "price_revisions" (
    "id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "proposed_by_id" UUID,
    "amount" INTEGER NOT NULL,
    "reason" VARCHAR(500),
    "status" "PriceRevisionStatus" NOT NULL DEFAULT 'PENDING',
    "responded_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "price_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_photos" (
    "id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "uploaded_by_id" UUID,
    "public_id" VARCHAR(255) NOT NULL,
    "version" INTEGER NOT NULL,
    "format" VARCHAR(10) NOT NULL,
    "delivery_type" VARCHAR(20) NOT NULL DEFAULT 'authenticated',
    "bytes" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_photos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "price_revisions_job_id_created_at_idx" ON "price_revisions"("job_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "job_photos_public_id_key" ON "job_photos"("public_id");

-- CreateIndex
CREATE INDEX "job_photos_job_id_created_at_idx" ON "job_photos"("job_id", "created_at");

-- AddForeignKey
ALTER TABLE "price_revisions" ADD CONSTRAINT "price_revisions_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_revisions" ADD CONSTRAINT "price_revisions_proposed_by_id_fkey" FOREIGN KEY ("proposed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_photos" ADD CONSTRAINT "job_photos_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_photos" ADD CONSTRAINT "job_photos_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Existing jobs: the agreed price starts as the accepted estimate.
UPDATE "jobs" SET "agreed_price" = "estimated_price" WHERE "agreed_price" IS NULL;
ALTER TABLE "jobs" ALTER COLUMN "agreed_price" SET NOT NULL;

-- One pending price revision per job.
CREATE UNIQUE INDEX "price_revisions_one_pending_per_job" ON "price_revisions"("job_id") WHERE "status" = 'PENDING';

-- Integrity checks
ALTER TABLE "provider_offers" ADD CONSTRAINT "provider_offers_inspection_fee_check" CHECK (
  ("price_type" = 'FIXED' AND "inspection_fee" IS NULL) OR
  ("price_type" = 'ESTIMATE' AND "inspection_fee" BETWEEN 0 AND 100000)
);
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_agreed_price_check" CHECK ("agreed_price" > 0);
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_amount_paid_check" CHECK ("amount_paid" IS NULL OR "amount_paid" >= 0);
ALTER TABLE "price_revisions" ADD CONSTRAINT "price_revisions_amount_check" CHECK ("amount" BETWEEN 100 AND 1000000);

-- Supabase: block Data API access; the backend connects as the table owner.
ALTER TABLE "price_revisions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "job_photos" ENABLE ROW LEVEL SECURITY;
