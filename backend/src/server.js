import http from "node:http";
import { env } from "./config/env.js";
import { prisma } from "./config/prisma.js";
import { createApp } from "./app.js";
import { shutdownOcr } from "./services/ocr/ocr.service.js";
import { cleanupOrphanImages } from "./services/request.service.js";

const app = createApp();
const server = http.createServer(app);

server.listen(env.PORT, () => {
  console.log(`ProntoGo API listening on http://localhost:${env.PORT}`);
});

// Remove problem photos that were uploaded but never attached to a request.
const ORPHAN_CLEANUP_MS = 60 * 60 * 1000;
setInterval(() => {
  cleanupOrphanImages()
    .then((n) => n && console.log(`Removed ${n} unused request photos`))
    .catch((error) => console.error("Orphan photo cleanup failed:", error.message));
}, ORPHAN_CLEANUP_MS).unref();

async function shutdown(signal) {
  console.log(`${signal} received, shutting down...`);
  server.close(async () => {
    await Promise.allSettled([prisma.$disconnect(), shutdownOcr()]);
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
