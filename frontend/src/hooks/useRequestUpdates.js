import { useEffect, useRef } from "react";
import { useSocketEvent } from "./useSocketEvent.js";

// Keeps customer request screens up to date. Calls `reload` when a request changes (search, offers), when its
// job changes (worker steps, cancellation), after a reconnect, and when the customer comes back to the tab
// (phones pause the live connection in the background). Pass `requestId` to follow only that request.
export function useRequestUpdates(reload, requestId) {
  const reloadRef = useRef(reload);
  reloadRef.current = reload;

  const onChange = (payload) => (!requestId || payload?.requestId === requestId) && reload();
  useSocketEvent("request:updated", onChange, { onReconnect: reload });
  useSocketEvent("job:status_updated", onChange);

  useEffect(() => {
    const onVisible = () => document.visibilityState === "visible" && reloadRef.current();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);
}
