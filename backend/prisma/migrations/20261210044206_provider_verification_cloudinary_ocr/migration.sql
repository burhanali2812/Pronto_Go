-- AlterEnum
BEGIN;
CREATE TYPE "DocumentType_new" AS ENUM ('CNIC_FRONT', 'UTILITY_BILL');
ALTER TABLE "verification_documents" ALTER COLUMN "type" TYPE "DocumentType_new" USING ("type"::text::"DocumentType_new");
ALTER TYPE "DocumentType" RENAME TO "DocumentType_old";
ALTER TYPE "DocumentType_new" RENAME TO "DocumentType";
DROP TYPE "public"."DocumentType_old";
COMMIT;

-- DropIndex
DROP INDEX "verification_documents_object_path_key";

-- DropIndex
DROP INDEX "verification_documents_provider_id_idx";

-- AlterTable
ALTER TABLE "provider_profiles" ADD COLUMN     "auto_approved" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "cnic_name" VARCHAR(120),
ADD COLUMN     "cnic_number" CHAR(13),
ADD COLUMN     "verification_checks" JSONB,
ALTER COLUMN "business_name" DROP NOT NULL;

-- AlterTable
ALTER TABLE "verification_documents" DROP COLUMN "bucket",
DROP COLUMN "mime_type",
DROP COLUMN "object_path",
DROP COLUMN "size_bytes",
ADD COLUMN     "bytes" INTEGER NOT NULL,
ADD COLUMN     "delivery_type" VARCHAR(20) NOT NULL DEFAULT 'authenticated',
ADD COLUMN     "format" VARCHAR(10) NOT NULL,
ADD COLUMN     "height" INTEGER,
ADD COLUMN     "ocr_confidence" DOUBLE PRECISION,
ADD COLUMN     "ocr_text" TEXT,
ADD COLUMN     "public_id" VARCHAR(255) NOT NULL,
ADD COLUMN     "resource_type" VARCHAR(10) NOT NULL DEFAULT 'image',
ADD COLUMN     "updated_at" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "version" INTEGER NOT NULL,
ADD COLUMN     "width" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "provider_profiles_cnic_number_key" ON "provider_profiles"("cnic_number");

-- CreateIndex
CREATE UNIQUE INDEX "verification_documents_public_id_key" ON "verification_documents"("public_id");

-- CreateIndex
CREATE UNIQUE INDEX "verification_documents_provider_id_type_key" ON "verification_documents"("provider_id", "type");


-- ProntoGo manual addition: CNIC number is exactly 13 digits.
ALTER TABLE "provider_profiles"
  ADD CONSTRAINT "provider_profiles_cnic_number_check" CHECK ("cnic_number" IS NULL OR "cnic_number" ~ '^[0-9]{13}$');
