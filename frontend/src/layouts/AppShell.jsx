import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router";
import {
  Briefcase,
  ClipboardList,
  Home,
  Inbox,
  LogOut,
  ShieldCheck,
  Store,
  User,
  Users,
} from "lucide-react";
import Logo from "../components/Logo.jsx";
import NotificationBell from "../components/NotificationBell.jsx";
import { NotificationsProvider } from "../context/NotificationsContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { homeForRole } from "../utils/roles.js";

const ROLE_LABEL = {
  CUSTOMER: "Customer",
  PROVIDER: "Provider",
  WORKER: "Worker",
  ADMIN: "Admin",
};

// Only links to screens that exist. More are added as features are built.
function navItems(role) {
  const items = [
    { to: homeForRole(role), label: "Home", icon: Home, end: true },
  ];
  if (role === "ADMIN")
    items.push({
      to: "/admin/providers",
      label: "Providers",
      icon: ShieldCheck,
    });
  if (role === "CUSTOMER") {
    items.push({ to: "/app/requests", label: "Requests", icon: ClipboardList });
    items.push({ to: "/app/shops", label: "Shops", icon: Store });
  }
  if (role === "PROVIDER") {
    items.push({ to: "/provider/requests", label: "Requests", icon: Inbox });
    items.push({ to: "/provider/jobs", label: "Jobs", icon: Briefcase });
    items.push({ to: "/provider/shop", label: "Shop", icon: Store });
    items.push({ to: "/provider/workers", label: "Workers", icon: Users });
  }
  items.push({ to: "/profile", label: "Profile", icon: User });
  return items;
}

export default function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);
  const items = navItems(user.role);

  async function handleLogout() {
    setLoggingOut(true);
    await logout();
    navigate("/login", { replace: true });
  }

  const desktopLink = ({ isActive }) =>
    `rounded-lg px-3 py-2 text-sm font-medium ${isActive ? "bg-brand-50 text-brand-700" : "text-ink-secondary hover:bg-slate-100 hover:text-ink"}`;
  const mobileLink = ({ isActive }) =>
    `flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium ${isActive ? "text-brand-600" : "text-ink-muted"}`;

  return (
    <NotificationsProvider>
      <div className="min-h-dvh pb-16 md:pb-0">
        <header className="sticky top-0 z-20 border-b border-line bg-white/95 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
            <NavLink to={homeForRole(user.role)} aria-label="ProntoGo home">
              <Logo />
            </NavLink>

            <nav
              aria-label="Main"
              className="hidden items-center gap-1 md:flex"
            >
              {items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={desktopLink}
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <div className="flex min-w-0 items-center gap-2">
              <NotificationBell />
              <div className="hidden min-w-0 text-right sm:block">
                <p className="truncate text-sm font-semibold">
                  {user.fullName}
                </p>
                <p className="text-xs text-ink-muted">
                  {ROLE_LABEL[user.role]}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium text-ink-secondary hover:bg-slate-100 hover:text-ink disabled:opacity-60"
              >
                <LogOut aria-hidden="true" className="h-4 w-4" />
                <span>{loggingOut ? "Logging out…" : "Log out"}</span>
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
          <Outlet />
        </main>

        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
        >
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={mobileLink}>
              <Icon aria-hidden="true" className="h-5 w-5" />
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
    </NotificationsProvider>
  );
}
