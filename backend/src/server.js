import http from "node:http";
import { env } from "./config/env.js";
import { prisma } from "./config/prisma.js";
import { createApp } from "./app.js";
import { shutdownOcr, warmUpOcr } from "./services/ocr/ocr.service.js";
import { resumeDocumentReading } from "./services/provider.service.js";
import { cleanupOrphanImages, retryStaleSubmittedRequests } from "./services/request.service.js";
import { closeDueBroadcasts } from "./services/matching/broadcast.service.js";
import { expireDueOffersAndReservations } from "./services/offer.service.js";
import { initSocket } from "./sockets/index.js";

const app = createApp();
const server = http.createServer(app);
const io = initSocket(server);

server.listen(env.PORT, () => {
  console.log(`ProntoGo API listening on http://localhost:${env.PORT}`);
});

// Open the database connections now so the first user request doesn't wait for them.
prisma.$queryRaw`SELECT 1`.catch((error) => console.error("Database warm-up failed:", error.message));
// Load the document reader now; otherwise the first CNIC/bill upload waits several extra seconds.
warmUpOcr();
// Documents are read in the background; finish any that a restart interrupted.
resumeDocumentReading()
  .then((n) => n && console.log(`Resumed reading ${n} verification documents`))
  .catch((error) => console.error("Resuming document reading failed:", error.message));

// Remove problem photos that were uploaded but never attached to a request.
const ORPHAN_CLEANUP_MS = 60 * 60 * 1000;
setInterval(() => {
  cleanupOrphanImages()
    .then((n) => n && console.log(`Removed ${n} unused request photos`))
    .catch((error) => console.error("Orphan photo cleanup failed:", error.message));
}, ORPHAN_CLEANUP_MS).unref();

// Expire offers (59 s) and worker holds, close ended response windows, retry failed first broadcasts.
const BROADCAST_SWEEP_MS = 5000;
let sweeping = false;
setInterval(async () => {
  if (sweeping) return;
  sweeping = true;
  try {
    await expireDueOffersAndReservations();
    await closeDueBroadcasts();
    await retryStaleSubmittedRequests();
  } catch (error) {
    console.error("Broadcast sweep failed:", error.message);
  } finally {
    sweeping = false;
  }
}, BROADCAST_SWEEP_MS).unref();

async function shutdown(signal) {
  console.log(`${signal} received, shutting down...`);
  // io.close() disconnects sockets and closes the HTTP server.
  io.close(async () => {
    await Promise.allSettled([prisma.$disconnect(), shutdownOcr()]);
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
