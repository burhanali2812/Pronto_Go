import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { listNotifications, markAllNotificationsRead, markNotificationRead } from "../services/notification.service.js";
import { useSocketEvent } from "../hooks/useSocketEvent.js";

const NotificationsContext = createContext(null);

// Notification history and unread count for the signed-in user, kept live by `notification:created`.
export function NotificationsProvider({ children }) {
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [status, setStatus] = useState("loading"); // loading | ready | error

  const load = useCallback(async () => {
    try {
      const data = await listNotifications();
      setItems(data.notifications);
      setUnreadCount(data.unreadCount);
      setHasMore(data.hasMore);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useSocketEvent(
    "notification:created",
    (payload) => {
      const n = payload?.notification;
      if (!n) return;
      setItems((list) => (list.some((x) => x.id === n.id) ? list : [n, ...list])); // ignore duplicates
      setUnreadCount((c) => c + 1);
    },
    { onReconnect: load },
  );

  const loadMore = useCallback(async () => {
    const last = items[items.length - 1];
    if (!last) return;
    const data = await listNotifications(last.createdAt);
    setItems((list) => [...list, ...data.notifications.filter((n) => !list.some((x) => x.id === n.id))]);
    setHasMore(data.hasMore);
  }, [items]);

  // Marks several notifications read at once (all updates of one request).
  const markRead = useCallback(async (ids) => {
    if (!ids.length) return;
    setItems((list) => list.map((n) => (ids.includes(n.id) && !n.readAt ? { ...n, readAt: new Date().toISOString() } : n)));
    setUnreadCount((c) => Math.max(0, c - ids.length));
    try {
      const results = await Promise.all(ids.map(markNotificationRead));
      // Answers can arrive in any order; the lowest count is the one with all of them read.
      setUnreadCount(Math.min(...results.map((r) => r.unreadCount)));
    } catch {
      /* the list reloads on the next visit */
    }
  }, []);

  const markAllRead = useCallback(async () => {
    await markAllNotificationsRead();
    setItems((list) => list.map((n) => (n.readAt ? n : { ...n, readAt: new Date().toISOString() })));
    setUnreadCount(0);
  }, []);

  const value = useMemo(() => ({ items, unreadCount, hasMore, status, load, loadMore, markRead, markAllRead }), [items, unreadCount, hasMore, status, load, loadMore, markRead, markAllRead]);
  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useNotifications() {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error("useNotifications must be used inside NotificationsProvider");
  return ctx;
}
