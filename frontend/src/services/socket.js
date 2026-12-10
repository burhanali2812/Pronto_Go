import { io } from "socket.io-client";

// Connects to the API origin (VITE_API_URL) or, in development, the same origin via the Vite proxy.
// Auth uses the same httpOnly cookie as the REST API.
function socketOrigin() {
  const base = import.meta.env.VITE_API_URL;
  return base ? new URL(base).origin : undefined;
}

export const socket = io(socketOrigin(), { autoConnect: false, withCredentials: true, transports: ["websocket", "polling"] });

export function connectSocket() {
  if (!socket.connected) socket.connect();
}

export function disconnectSocket() {
  socket.disconnect();
}
