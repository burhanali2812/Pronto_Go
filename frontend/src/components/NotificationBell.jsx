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
      className={({ isActive }) => `relative grid h-11 w-11 place-items-center rounded-lg ${isActive ? "bg-brand-50 text-brand-700" : "text-ink-secondary hover:bg-slate-100 hover:text-ink"}`}
    >
      <Bell aria-hidden="true" className="h-5 w-5" />
      {unreadCount > 0 && (
        <span aria-hidden="true" className="absolute top-1.5 right-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      )}
    </NavLink>
  );
}
