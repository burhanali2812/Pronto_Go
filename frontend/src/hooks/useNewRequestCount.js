import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { listIncomingRequests } from "../services/provider.service.js";
import { peek, prefetch, subscribe } from "../utils/cache.js";
import { useSocketEvent } from "./useSocketEvent.js";

const LIST = "/provider/requests";
const onIncoming = (fn) => subscribe("incoming", fn);
const getIncoming = () => peek("incoming");

// How many open customer requests this provider has not opened yet (the same ones the list marks "New").
// Live: goes up when a request arrives and down when one is opened or closes.
export function useNewRequestCount(enabled, pathname) {
  const data = useSyncExternalStore(onIncoming, getIncoming);
  const [opened, setOpened] = useState([]); // opened in this visit: drop them at once, without another request

  const openId = pathname.startsWith(`${LIST}/`) ? pathname.slice(LIST.length + 1) : null;
  useEffect(() => {
    if (openId) setOpened((ids) => (ids.includes(openId) ? ids : [...ids, openId]));
  }, [openId]);

  // The request list page reloads the same data itself, so don't fetch it twice there.
  const load = useCallback(() => {
    if (enabled && pathname !== LIST) listIncomingRequests().catch(() => {});
  }, [enabled, pathname]);

  useEffect(() => {
    if (enabled) prefetch("incoming", listIncomingRequests);
  }, [enabled]);
  useEffect(() => {
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [load]);
  useSocketEvent("request:new", load, { onReconnect: load });
  useSocketEvent("request:closed", load);

  if (!enabled || !data) return 0;
  return data.requests.filter((r) => r.isOpen && !r.viewed && !opened.includes(r.requestId)).length;
}
