import { PrismaClient } from "@prisma/client";
import { isProduction } from "./env.js";

const base = new PrismaClient({
  log: isProduction ? ["error"] : ["warn", "error"],
  // Interactive transactions default to 5 s, which multi-step transactions exceed when the database
  // is far away (~1 s per query to the Supabase pooler from development machines).
  transactionOptions: { maxWait: 10_000, timeout: 20_000 },
});

// "Could not reach the database" errors mean the query never ran, so retrying is safe.
// Short network drops to the remote pooler then don't surface to users as failures.
const RETRY_DELAYS_MS = [400, 1500];
const isUnreachable = (error) =>
  error?.code === "P1001" ||
  error?.code === "P1002" ||
  error?.name === "PrismaClientInitializationError" ||
  /Can't reach database server/.test(error?.message ?? "");
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const prisma = base.$extends({
  query: {
    async $allOperations({ args, query }) {
      for (let attempt = 0; ; attempt += 1) {
        try {
          return await query(args);
        } catch (error) {
          if (attempt >= RETRY_DELAYS_MS.length || !isUnreachable(error)) throw error;
          await wait(RETRY_DELAYS_MS[attempt]);
        }
      }
    },
  },
});
