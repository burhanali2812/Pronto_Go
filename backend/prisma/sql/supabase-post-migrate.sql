-- Run once per database after the first `prisma migrate deploy/dev`:
--   npm run db:post-migrate
-- Prisma creates _prisma_migrations itself, so this cannot live inside a migration
-- (the shadow database would not have the table). Idempotent.
ALTER TABLE "_prisma_migrations" ENABLE ROW LEVEL SECURITY;
