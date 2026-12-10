-- CreateEnum
CREATE TYPE "CatalogItemType" AS ENUM ('SERVICE', 'PRODUCT');

-- CreateTable
CREATE TABLE "shop_catalog_items" (
    "id" UUID NOT NULL,
    "provider_id" UUID NOT NULL,
    "type" "CatalogItemType" NOT NULL DEFAULT 'SERVICE',
    "name" VARCHAR(120) NOT NULL,
    "description" VARCHAR(500),
    "price_amount" INTEGER,
    "image_public_id" VARCHAR(255),
    "image_url" VARCHAR(500),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shop_catalog_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "favorite_shops" (
    "user_id" UUID NOT NULL,
    "provider_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "favorite_shops_pkey" PRIMARY KEY ("user_id","provider_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "shop_catalog_items_image_public_id_key" ON "shop_catalog_items"("image_public_id");

-- CreateIndex
CREATE INDEX "shop_catalog_items_provider_id_is_active_idx" ON "shop_catalog_items"("provider_id", "is_active");

-- CreateIndex
CREATE INDEX "favorite_shops_provider_id_idx" ON "favorite_shops"("provider_id");

-- AddForeignKey
ALTER TABLE "shop_catalog_items" ADD CONSTRAINT "shop_catalog_items_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "provider_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorite_shops" ADD CONSTRAINT "favorite_shops_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorite_shops" ADD CONSTRAINT "favorite_shops_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "provider_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Data checks
ALTER TABLE "shop_catalog_items" ADD CONSTRAINT "shop_catalog_items_price_check" CHECK ("price_amount" IS NULL OR ("price_amount" >= 1 AND "price_amount" <= 1000000));
ALTER TABLE "shop_catalog_items" ADD CONSTRAINT "shop_catalog_items_image_pair_check" CHECK (("image_public_id" IS NULL) = ("image_url" IS NULL));

-- Block the Supabase Data API roles (same as other tables).
ALTER TABLE "shop_catalog_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "favorite_shops" ENABLE ROW LEVEL SECURITY;
