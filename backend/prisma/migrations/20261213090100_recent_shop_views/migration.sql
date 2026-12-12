-- "Recently visited shops" on Find shops (decision 2026-12-13). One row per customer and shop.

-- CreateTable
CREATE TABLE "recent_shop_views" (
    "user_id" UUID NOT NULL,
    "provider_id" UUID NOT NULL,
    "viewed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recent_shop_views_pkey" PRIMARY KEY ("user_id","provider_id")
);

-- CreateIndex
CREATE INDEX "recent_shop_views_user_id_viewed_at_idx" ON "recent_shop_views"("user_id", "viewed_at");

-- CreateIndex
CREATE INDEX "recent_shop_views_provider_id_idx" ON "recent_shop_views"("provider_id");

-- AddForeignKey
ALTER TABLE "recent_shop_views" ADD CONSTRAINT "recent_shop_views_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recent_shop_views" ADD CONSTRAINT "recent_shop_views_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "provider_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Supabase: the API never goes through PostgREST, so block it there like every other table.
ALTER TABLE "recent_shop_views" ENABLE ROW LEVEL SECURITY;
