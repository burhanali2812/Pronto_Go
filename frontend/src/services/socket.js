import { io } from "socket.io-client";

// Connects to the API origin (VITE_API_URL) or, in development, the same origin via the Vite proxy.
// Auth uses the same httpOnly cookie as the REST API.
function socketOrigin() {
  const base = import.meta.env.VITE_API_URL;
  return base ? new URL(base).origin : undefined;
}

// Starts with long-polling and upgrades to WebSocket when possible (the Vercel /socket.io rewrite only supports polling).
export const socket = io(socketOrigin(), { autoConnect: false, withCredentials: true, transports: ["polling", "websocket"] });

export function connectSocket() {
  if (!socket.connected) socket.connect();
}

export function disconnectSocket() {
  socket.disconnect();
}
