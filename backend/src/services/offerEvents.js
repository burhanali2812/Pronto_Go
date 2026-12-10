// Socket notifications for offers and worker reservations (CLAUDE.md §15 offer/worker events).
import { emitToProviders, emitToUser } from "../sockets/emitter.js";

export const OFFER_EVENTS = {
  submitted: "offer:submitted",
  expired: "offer:expired",
  withdrawn: "offer:withdrawn",
  workerReserved: "worker:reserved",
  workerReleased: "worker:released",
};

// Tells the provider (workers list, request page) and the worker (home screen) that a hold changed.
export function announceWorker(event, { providerId, requestId, workerId, workerUserId }) {
  emitToProviders([providerId], event, { requestId, workerId });
  if (workerUserId) emitToUser(workerUserId, event, { requestId, workerId });
}

export function announceReleased(reservations) {
  for (const r of reservations ?? []) {
    if (r) announceWorker(OFFER_EVENTS.workerReleased, { providerId: r.providerId, requestId: r.requestId, workerId: r.workerId, workerUserId: r.worker?.userId });
  }
}
