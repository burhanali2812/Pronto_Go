-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('SUBMITTED', 'SEARCHING', 'NO_RESPONSE', 'ACCEPTED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PreferredTime" AS ENUM ('ASAP', 'SCHEDULED');

-- CreateTable
CREATE TABLE "service_requests" (
    "id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "service_id" UUID,
    "description" VARCHAR(2000) NOT NULL,
    "used_voice" BOOLEAN NOT NULL DEFAULT false,
    "address_line" VARCHAR(255) NOT NULL,
    "city" VARCHAR(80),
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "radius_km" INTEGER NOT NULL,
    "response_window_minutes" INTEGER NOT NULL,
    "preferred_time" "PreferredTime" NOT NULL DEFAULT 'ASAP',
    "preferred_at" TIMESTAMP(3),
    "status" "RequestStatus" NOT NULL DEFAULT 'SUBMITTED',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "service_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "request_images" (
    "id" UUID NOT NULL,
    "request_id" UUID,
    "uploaded_by_id" UUID NOT NULL,
    "public_id" VARCHAR(255) NOT NULL,
    "version" INTEGER NOT NULL,
    "format" VARCHAR(10) NOT NULL,
    "delivery_type" VARCHAR(20) NOT NULL DEFAULT 'authenticated',
    "bytes" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "request_images_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "service_requests_customer_id_created_at_idx" ON "service_requests"("customer_id", "created_at");

-- CreateIndex
CREATE INDEX "service_requests_status_created_at_idx" ON "service_requests"("status", "created_at");

-- CreateIndex
CREATE INDEX "service_requests_category_id_status_idx" ON "service_requests"("category_id", "status");

-- CreateIndex
CREATE INDEX "service_requests_latitude_longitude_idx" ON "service_requests"("latitude", "longitude");

-- CreateIndex
CREATE UNIQUE INDEX "request_images_public_id_key" ON "request_images"("public_id");

-- CreateIndex
CREATE INDEX "request_images_uploaded_by_id_request_id_idx" ON "request_images"("uploaded_by_id", "request_id");

-- CreateIndex
CREATE INDEX "request_images_request_id_created_at_idx" ON "request_images"("request_id", "created_at");

-- AddForeignKey
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "service_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_service_id_fkey" FOREIGN KEY ("service_id") REFERENCES "services"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "request_images" ADD CONSTRAINT "request_images_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "service_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "request_images" ADD CONSTRAINT "request_images_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ProntoGo manual additions
ALTER TABLE "service_requests"
  ADD CONSTRAINT "service_requests_radius_check" CHECK ("radius_km" BETWEEN 1 AND 50),
  ADD CONSTRAINT "service_requests_response_window_check" CHECK ("response_window_minutes" BETWEEN 5 AND 30),
  ADD CONSTRAINT "service_requests_preferred_at_check" CHECK (("preferred_time" = 'ASAP' AND "preferred_at" IS NULL) OR ("preferred_time" = 'SCHEDULED' AND "preferred_at" IS NOT NULL));

-- Supabase Data API protection (no policies = no access via anon/authenticated keys).
ALTER TABLE "service_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "request_images"   ENABLE ROW LEVEL SECURITY;
