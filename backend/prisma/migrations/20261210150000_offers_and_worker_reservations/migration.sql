-- CreateEnum
CREATE TYPE "ReservationStatus" AS ENUM ('PREPARING', 'OFFERED', 'RELEASED', 'CONVERTED');

-- CreateEnum
CREATE TYPE "OfferStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'WITHDRAWN', 'CLOSED');

-- AlterTable
ALTER TABLE "request_recipients" ADD COLUMN     "skipped_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "worker_reservations" (
    "id" UUID NOT NULL,
    "worker_id" UUID NOT NULL,
    "provider_id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "status" "ReservationStatus" NOT NULL DEFAULT 'PREPARING',
    "expires_at" TIMESTAMP(3) NOT NULL,
    "released_at" TIMESTAMP(3),
    "release_reason" VARCHAR(30),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "worker_reservations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "provider_offers" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "provider_id" UUID NOT NULL,
    "worker_id" UUID NOT NULL,
    "reservation_id" UUID NOT NULL,
    "price_amount" INTEGER NOT NULL,
    "arrival_minutes" INTEGER,
    "at_preferred_time" BOOLEAN NOT NULL DEFAULT false,
    "note" VARCHAR(300),
    "status" "OfferStatus" NOT NULL DEFAULT 'PENDING',
    "expires_at" TIMESTAMP(3) NOT NULL,
    "closed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "provider_offers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "worker_reservations_status_expires_at_idx" ON "worker_reservations"("status", "expires_at");

-- CreateIndex
CREATE INDEX "worker_reservations_request_id_status_idx" ON "worker_reservations"("request_id", "status");

-- CreateIndex
CREATE INDEX "worker_reservations_worker_id_status_idx" ON "worker_reservations"("worker_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "provider_offers_reservation_id_key" ON "provider_offers"("reservation_id");

-- CreateIndex
CREATE INDEX "provider_offers_status_expires_at_idx" ON "provider_offers"("status", "expires_at");

-- CreateIndex
CREATE INDEX "provider_offers_request_id_status_idx" ON "provider_offers"("request_id", "status");

-- CreateIndex
CREATE INDEX "provider_offers_provider_id_created_at_idx" ON "provider_offers"("provider_id", "created_at");

-- AddForeignKey
ALTER TABLE "worker_reservations" ADD CONSTRAINT "worker_reservations_worker_id_fkey" FOREIGN KEY ("worker_id") REFERENCES "workers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "worker_reservations" ADD CONSTRAINT "worker_reservations_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "provider_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "worker_reservations" ADD CONSTRAINT "worker_reservations_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "service_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "provider_offers" ADD CONSTRAINT "provider_offers_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "service_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "provider_offers" ADD CONSTRAINT "provider_offers_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "provider_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "provider_offers" ADD CONSTRAINT "provider_offers_worker_id_fkey" FOREIGN KEY ("worker_id") REFERENCES "workers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "provider_offers" ADD CONSTRAINT "provider_offers_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "worker_reservations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- One active reservation per worker, and per provider per request (business rule 5).
CREATE UNIQUE INDEX "worker_reservations_one_active_per_worker" ON "worker_reservations"("worker_id") WHERE "status" IN ('PREPARING', 'OFFERED');
CREATE UNIQUE INDEX "worker_reservations_one_active_per_provider_request" ON "worker_reservations"("provider_id", "request_id") WHERE "status" IN ('PREPARING', 'OFFERED');

-- One pending offer per provider per request.
CREATE UNIQUE INDEX "provider_offers_one_pending_per_provider_request" ON "provider_offers"("provider_id", "request_id") WHERE "status" = 'PENDING';

-- Integrity checks
ALTER TABLE "provider_offers" ADD CONSTRAINT "provider_offers_price_check" CHECK ("price_amount" BETWEEN 100 AND 1000000);
ALTER TABLE "provider_offers" ADD CONSTRAINT "provider_offers_arrival_check" CHECK (
  ("at_preferred_time" = true AND "arrival_minutes" IS NULL) OR
  ("at_preferred_time" = false AND "arrival_minutes" BETWEEN 5 AND 240)
);
ALTER TABLE "worker_reservations" ADD CONSTRAINT "worker_reservations_released_check" CHECK (("status" = 'RELEASED') = ("released_at" IS NOT NULL));

-- Supabase: block Data API access; the backend connects as the table owner.
ALTER TABLE "worker_reservations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "provider_offers" ENABLE ROW LEVEL SECURITY;
