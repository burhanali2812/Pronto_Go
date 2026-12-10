import { useEffect, useRef } from "react";
import { socket } from "../services/socket.js";

// Subscribes to a Socket.IO event for the lifetime of the component. `onReconnect` runs after the
// connection drops and comes back, so screens can reload anything they missed.
export function useSocketEvent(event, handler, { onReconnect } = {}) {
  const handlerRef = useRef(handler);
  const reconnectRef = useRef(onReconnect);
  handlerRef.current = handler;
  reconnectRef.current = onReconnect;

  useEffect(() => {
    const listener = (payload) => handlerRef.current(payload);
    let wasDisconnected = false;
    const onDisconnect = () => (wasDisconnected = true);
    const onConnect = () => {
      if (wasDisconnected) reconnectRef.current?.();
      wasDisconnected = false;
    };
    socket.on(event, listener);
    socket.on("disconnect", onDisconnect);
    socket.on("connect", onConnect);
    return () => {
      socket.off(event, listener);
      socket.off("disconnect", onDisconnect);
      socket.off("connect", onConnect);
    };
  }, [event]);
}
