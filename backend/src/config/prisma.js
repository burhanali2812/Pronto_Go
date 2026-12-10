import { PrismaClient } from "@prisma/client";
import { isProduction } from "./env.js";

export const prisma = new PrismaClient({
  log: isProduction ? ["error"] : ["warn", "error"],
  // Interactive transactions default to 5 s, which multi-step transactions exceed when the database
  // is far away (~1 s per query to the Supabase pooler from development machines).
  transactionOptions: { maxWait: 10_000, timeout: 20_000 },
});
