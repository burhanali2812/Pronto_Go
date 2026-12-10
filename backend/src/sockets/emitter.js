// Thin wrapper so services can emit without knowing whether Socket.IO is running (it is not in tests).
let io = null;

export function setIo(instance) {
  io = instance;
}

export const rooms = {
  user: (userId) => `user:${userId}`,
  provider: (providerId) => `provider:${providerId}`,
};

export function emitToUser(userId, event, payload) {
  io?.to(rooms.user(userId)).emit(event, payload);
}

export function emitToProviders(providerIds, event, payload) {
  if (!io || providerIds.length === 0) return;
  io.to(providerIds.map(rooms.provider)).emit(event, payload);
}
