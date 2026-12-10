-- CreateEnum
CREATE TYPE "DescriptionLanguage" AS ENUM ('URDU', 'ROMAN_URDU');

-- AlterTable
ALTER TABLE "provider_profiles" ADD COLUMN     "description_language" "DescriptionLanguage" NOT NULL DEFAULT 'ROMAN_URDU';

-- AlterTable
ALTER TABLE "service_requests" ADD COLUMN     "current_round" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "description_roman" VARCHAR(4000),
ADD COLUMN     "description_urdu" VARCHAR(4000),
ADD COLUMN     "search_ends_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "request_broadcasts" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "round" INTEGER NOT NULL,
    "radius_km" INTEGER NOT NULL,
    "response_window_minutes" INTEGER NOT NULL,
    "providers_notified" INTEGER NOT NULL DEFAULT 0,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ends_at" TIMESTAMP(3) NOT NULL,
    "ended_at" TIMESTAMP(3),

    CONSTRAINT "request_broadcasts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "request_recipients" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "broadcast_id" UUID NOT NULL,
    "provider_id" UUID NOT NULL,
    "distance_km" DOUBLE PRECISION NOT NULL,
    "notified_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "viewed_at" TIMESTAMP(3),

    CONSTRAINT "request_recipients_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "request_broadcasts_ended_at_ends_at_idx" ON "request_broadcasts"("ended_at", "ends_at");

-- CreateIndex
CREATE UNIQUE INDEX "request_broadcasts_request_id_round_key" ON "request_broadcasts"("request_id", "round");

-- CreateIndex
CREATE INDEX "request_recipients_provider_id_notified_at_idx" ON "request_recipients"("provider_id", "notified_at");

-- CreateIndex
CREATE INDEX "request_recipients_broadcast_id_idx" ON "request_recipients"("broadcast_id");

-- CreateIndex
CREATE UNIQUE INDEX "request_recipients_request_id_provider_id_key" ON "request_recipients"("request_id", "provider_id");

-- AddForeignKey
ALTER TABLE "request_broadcasts" ADD CONSTRAINT "request_broadcasts_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "service_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "request_recipients" ADD CONSTRAINT "request_recipients_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "service_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "request_recipients" ADD CONSTRAINT "request_recipients_broadcast_id_fkey" FOREIGN KEY ("broadcast_id") REFERENCES "request_broadcasts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "request_recipients" ADD CONSTRAINT "request_recipients_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "provider_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Integrity checks
ALTER TABLE "request_broadcasts" ADD CONSTRAINT "request_broadcasts_round_check" CHECK ("round" >= 1);
ALTER TABLE "request_broadcasts" ADD CONSTRAINT "request_broadcasts_radius_check" CHECK ("radius_km" BETWEEN 1 AND 50);
ALTER TABLE "request_broadcasts" ADD CONSTRAINT "request_broadcasts_window_check" CHECK ("response_window_minutes" BETWEEN 5 AND 30);
ALTER TABLE "request_broadcasts" ADD CONSTRAINT "request_broadcasts_ends_after_start_check" CHECK ("ends_at" > "started_at");
ALTER TABLE "request_recipients" ADD CONSTRAINT "request_recipients_distance_check" CHECK ("distance_km" >= 0);

-- Supabase: block Data API access; the backend connects as the table owner.
ALTER TABLE "request_broadcasts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "request_recipients" ENABLE ROW LEVEL SECURITY;
