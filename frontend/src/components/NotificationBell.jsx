import { NavLink } from "react-router";
import { Bell } from "lucide-react";
import { useNotifications } from "../context/NotificationsContext.jsx";

export default function NotificationBell() {
  const { unreadCount } = useNotifications();
  const label = unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications";
  return (
    <NavLink
      to="/notifications"
      aria-label={label}
      className={({ isActive }) => `group relative grid h-11 w-11 place-items-center rounded-full border transition-colors ${isActive ? "border-brand-100 bg-brand-50 text-brand-700" : "border-line bg-surface/70 text-ink-secondary hover:border-brand-200 hover:text-ink"}`}
    >
      <Bell aria-hidden="true" className={`h-5 w-5 transition-transform group-hover:-rotate-12 ${unreadCount ? "origin-top motion-safe:animate-wiggle" : ""}`} />
      {unreadCount > 0 && (
        <span aria-hidden="true" className="absolute -top-1.5 -right-1.5 grid h-5 min-w-5 place-items-center">
          <span className="absolute inset-0 rounded-full bg-red-500 motion-safe:animate-pulse-ring" />
          <span className="relative grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white ring-2 ring-surface">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        </span>
      )}
    </NavLink>
  );
}
