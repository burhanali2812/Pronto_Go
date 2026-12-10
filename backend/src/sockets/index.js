import { Server } from "socket.io";
import { env } from "../config/env.js";
import { verifyAccessToken } from "../utils/jwt.js";
import { findUserById } from "../repositories/user.repository.js";
import { findProviderByUserId } from "../repositories/provider.repository.js";
import { AUTH_COOKIE } from "../middleware/auth.js";
import { rooms, setIo } from "./emitter.js";

function readCookie(header, name) {
  for (const part of (header ?? "").split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

// Same rules as the HTTP `authenticate` middleware: valid JWT, user reloaded from the DB, active account.
async function authenticateSocket(socket, next) {
  try {
    const token = socket.handshake.auth?.token || readCookie(socket.handshake.headers.cookie, AUTH_COOKIE);
    const payload = verifyAccessToken(token);
    const user = payload?.sub ? await findUserById(payload.sub) : null;
    if (!user || user.status !== "ACTIVE") return next(new Error("UNAUTHORIZED"));
    socket.data.user = { id: user.id, role: user.role };
    if (user.role === "PROVIDER") {
      const provider = await findProviderByUserId(user.id);
      socket.data.providerId = provider?.id ?? null;
    }
    next();
  } catch {
    next(new Error("UNAUTHORIZED"));
  }
}

// Clients only listen; all state changes go through the authenticated REST API.
export function initSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: env.CLIENT_URL, credentials: true },
    serveClient: false,
    maxHttpBufferSize: 10_000,
  });
  io.use(authenticateSocket);
  io.on("connection", (socket) => {
    socket.join(rooms.user(socket.data.user.id));
    if (socket.data.providerId) socket.join(rooms.provider(socket.data.providerId));
  });
  setIo(io);
  return io;
}
