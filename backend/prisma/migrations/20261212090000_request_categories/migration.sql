-- Multi-service requests (decision 2026-12-12): every service a request is for, up to 3.
-- Additive only: service_requests.category_id / service_id stay as the main service.

-- CreateTable
CREATE TABLE "request_categories" (
    "request_id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "service_id" UUID,
    "position" SMALLINT NOT NULL DEFAULT 0,

    CONSTRAINT "request_categories_pkey" PRIMARY KEY ("request_id","category_id")
);

-- CreateIndex
CREATE INDEX "request_categories_category_id_idx" ON "request_categories"("category_id");

-- AddForeignKey
ALTER TABLE "request_categories" ADD CONSTRAINT "request_categories_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "service_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "request_categories" ADD CONSTRAINT "request_categories_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "service_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "request_categories" ADD CONSTRAINT "request_categories_service_id_fkey" FOREIGN KEY ("service_id") REFERENCES "services"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Existing requests: their single service becomes the main (position 0) entry.
INSERT INTO "request_categories" ("request_id", "category_id", "service_id", "position")
SELECT "id", "category_id", "service_id", 0 FROM "service_requests"
ON CONFLICT DO NOTHING;

-- Supabase: block direct access through the public API (the backend uses its own connection).
ALTER TABLE "request_categories" ENABLE ROW LEVEL SECURITY;
