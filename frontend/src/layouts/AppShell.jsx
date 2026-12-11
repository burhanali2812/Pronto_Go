import { Suspense, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import {
  Bell,
  Briefcase,
  ClipboardList,
  History,
  Home,
  Inbox,
  LayoutDashboard,
  LogOut,
  Plus,
  Settings2,
  Sparkles,
  UserPlus,
  Wrench,
  ShieldCheck,
  Store,
  UserRound,
  Users,
} from "lucide-react";
import Logo from "../components/Logo.jsx";
import NotificationBell from "../components/NotificationBell.jsx";
import { NotificationsProvider, useNotifications } from "../context/NotificationsContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { PRELOAD } from "../pages/lazyPages.js";
import PageSkeleton from "../components/ui/PageSkeleton.jsx";
import { prefetchData } from "../services/prefetch.js";

// Loads a page's code and warms its data (on hover, focus, touch and when idle) so navigation feels instant.
const preload = (to) => {
  PRELOAD[to]?.preload().catch(() => {});
  prefetchData(to);
};

// One helpful, real shortcut per role at the bottom of the sidebar.
const PROMO = {
  CUSTOMER: { title: "Something broken?", text: "Describe it in Urdu or English and get offers from verified pros.", to: "/app/request/new", section: "/app/request", cta: "New request", icon: Wrench },
  PROVIDER: { title: "Grow your team", text: "Add workers so you can take more jobs at the same time.", to: "/provider/workers/new", section: "/provider/workers", cta: "Add worker", icon: UserPlus },
  ADMIN: { title: "Verification queue", text: "Review new businesses so they can start getting requests.", to: "/admin/providers", section: "/admin/providers", cta: "Review providers", icon: ShieldCheck },
};

/*
 * Layout follows the reference prototypes:
 * - Customer: dark navy sidebar with a mint active marker (customer prototype).
 * - Provider, worker, admin: white sidebar with grouped links and a blue active marker (provider prototype).
 * Phones and tablets get a top bar plus a bottom navigation instead of the sidebar.
 * Only screens that exist are linked.
 */
const NAV = {
  CUSTOMER: {
    workspace: "Customer app",
    account: "Personal account",
    groups: [
      {
        label: "Your everyday, simplified",
        items: [
          { to: "/app", label: "Home", icon: Home, end: true, info: "What service do you need today?" },
          { to: "/app/request/new", label: "New request", icon: Plus, info: "Describe your problem and get offers" },
          { to: "/app/requests", label: "My requests", icon: ClipboardList, info: "Offers, jobs and price approvals" },
          { to: "/app/shops", label: "Find shops", icon: Store, info: "Browse local businesses near you" },
          { to: "/notifications", label: "Notifications", icon: Bell, info: "Updates about your requests" },
          { to: "/profile", label: "Profile", icon: UserRound, info: "Your account details" },
        ],
      },
    ],
    mobile: ["/app", "/app/requests", "/app/request/new", "/app/shops", "/profile"],
  },
  PROVIDER: {
    workspace: "Provider workspace",
    account: "Service provider",
    groups: [
      {
        label: "Daily work",
        items: [
          { to: "/provider", label: "Dashboard", icon: LayoutDashboard, end: true, info: "Overview and quick actions" },
          { to: "/provider/requests", label: "Requests", icon: Inbox, info: "Review customer requests" },
          { to: "/provider/jobs", label: "Jobs", icon: Briefcase, info: "Track accepted jobs" },
          { to: "/provider/workers", label: "Workers", icon: Users, info: "Manage your team" },
        ],
      },
      {
        label: "Business",
        items: [
          { to: "/provider/shop", label: "My shop", icon: Store, info: "Shop profile and catalog" },
          { to: "/provider/setup", label: "Business & documents", icon: ShieldCheck, info: "Business details and verification" },
        ],
      },
      {
        label: "Account",
        items: [
          { to: "/notifications", label: "Notifications", icon: Bell, info: "Read workspace updates" },
          { to: "/profile", label: "My profile", icon: UserRound, info: "Your contact details" },
        ],
      },
    ],
    mobile: ["/provider", "/provider/requests", "/provider/jobs", "/provider/workers", "/provider/shop"],
  },
  WORKER: {
    workspace: "Worker app",
    account: "Worker",
    groups: [
      {
        label: "My work",
        items: [
          { to: "/worker", label: "Today", icon: Home, end: true, info: "Your current job" },
          { to: "/worker/jobs/past", label: "Past jobs", icon: History, info: "Jobs you finished" },
          { to: "/notifications", label: "Alerts", icon: Bell, info: "New jobs and updates" },
          { to: "/profile", label: "Profile", icon: UserRound, info: "Your details" },
        ],
      },
    ],
    mobile: ["/worker", "/worker/jobs/past", "/notifications", "/profile"],
  },
  ADMIN: {
    workspace: "Admin console",
    account: "Administrator",
    groups: [
      {
        label: "Platform",
        items: [
          { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true, info: "Platform overview" },
          { to: "/admin/providers", label: "Providers", icon: ShieldCheck, info: "Review provider verification" },
        ],
      },
      {
        label: "Account",
        items: [
          { to: "/notifications", label: "Notifications", icon: Bell, info: "Items that need attention" },
          { to: "/profile", label: "Profile", icon: Settings2, info: "Your account details" },
        ],
      },
    ],
    mobile: ["/admin", "/admin/providers", "/notifications", "/profile"],
  },
};

const MOBILE_LABEL = { "/app/request/new": "New", "/app/requests": "Requests", "/app/shops": "Shops", "/provider/shop": "Shop" };

function initials(name) {
  return name
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function isActive(item, pathname) {
  return item.end ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`);
}

function UnreadCount({ dark, active }) {
  const { unreadCount } = useNotifications();
  if (!unreadCount) return null;
  return (
    <span className={`ml-auto rounded-md px-1.5 py-0.5 text-[10px] font-bold ${dark ? "bg-mint text-sidebar" : active ? "bg-white text-brand-700" : "bg-brand-600 text-white"}`}>
      {unreadCount > 99 ? "99+" : unreadCount}
    </span>
  );
}

function PromoCard({ promo, dark }) {
  const Icon = promo.icon;
  return (
    <div className={`relative mt-6 shrink-0 overflow-hidden rounded-xl p-4 ${dark ? "bg-white/[0.06] ring-1 ring-white/10" : "bg-brand-gradient text-white shadow-lift"}`}>
      <div aria-hidden="true" className="bg-dots-light absolute inset-0 opacity-60" />
      <span aria-hidden="true" className="absolute -top-6 -right-6 h-20 w-20 rounded-full border-[10px] border-white/10" />
      <span aria-hidden="true" className={`absolute top-4 right-4 h-1.5 w-1.5 rounded-full motion-safe:animate-float ${dark ? "bg-mint" : "bg-white/70"}`} />
      <span className={`relative grid h-9 w-9 place-items-center rounded-lg motion-safe:animate-float-slow ${dark ? "bg-mint text-sidebar" : "bg-white/20 text-white"}`}>
        <Icon aria-hidden="true" className="h-[18px] w-[18px]" />
      </span>
      <p className="relative mt-3 text-sm font-semibold">{promo.title}</p>
      <p className={`relative mt-1 text-xs leading-relaxed ${dark ? "text-sidebar-muted" : "text-white/80"}`}>{promo.text}</p>
      <NavLink
        to={promo.to}
        onMouseEnter={() => preload(promo.to)}
        className={`relative mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-transform hover:-translate-y-0.5 ${dark ? "bg-mint text-sidebar" : "bg-white text-brand-700"}`}
      >
        <Sparkles aria-hidden="true" className="h-3.5 w-3.5" /> {promo.cta}
      </NavLink>
    </div>
  );
}

function Sidebar({ config, user, dark, onLogout, loggingOut }) {
  const link = ({ isActive: active }) =>
    dark
      ? `group relative flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-all duration-200 ${active ? "bg-white/10 text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)] before:absolute before:-left-5 before:h-6 before:w-[3px] before:rounded-r before:bg-mint" : "text-sidebar-muted hover:translate-x-0.5 hover:bg-white/[0.06] hover:text-white"}`
      : `group relative flex min-h-11 items-center gap-3 rounded-lg px-3 text-[13px] transition-all duration-200 ${active ? "bg-brand-gradient font-semibold text-white shadow-lift" : "font-medium text-ink-secondary hover:translate-x-0.5 hover:bg-page hover:text-ink"}`;
  const iconTile = (active) =>
    dark
      ? `grid h-8 w-8 shrink-0 place-items-center rounded-md transition-colors ${active ? "bg-mint text-sidebar" : "bg-white/[0.06] group-hover:bg-white/10"}`
      : `grid h-8 w-8 shrink-0 place-items-center rounded-md transition-colors ${active ? "bg-white/20" : "bg-page group-hover:bg-white"}`;
  const promo = PROMO[user.role];

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-30 hidden w-[256px] no-scrollbar flex-col overflow-y-auto lg:flex ${dark ? "bg-hero px-5 pt-7 pb-5 text-white" : "border-r border-line bg-white px-4 pt-6"}`}
    >
      {/* Decorative background */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {dark ? (
          <>
            <div className="bg-grid absolute inset-0 opacity-60" />
            <div className="absolute -top-24 -right-20 h-64 w-64 rounded-full bg-mint/20 blur-3xl" />
            <div className="absolute bottom-10 -left-24 h-56 w-56 rounded-full bg-brand-500/30 blur-3xl" />
          </>
        ) : (
          <>
            <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-brand-50/80 to-transparent" />
            <div className="bg-dots fade-mask-b absolute inset-x-0 top-0 h-48 opacity-50" />
          </>
        )}
      </div>

      <NavLink to={config.groups[0].items[0].to} aria-label="ProntoGo home" className="relative px-1">
        <Logo light={dark} tagline fullClass="h-12" />
      </NavLink>
      <p className={`relative mt-4 mb-6 inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-[0.12em] uppercase ${dark ? "bg-white/[0.07] text-mint ring-1 ring-white/10" : "bg-brand-50 text-brand-700 ring-1 ring-brand-100"}`}>
        <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${dark ? "bg-mint" : "bg-brand-600"}`} />
        {config.workspace}
      </p>

      <nav aria-label="Main" className="relative shrink-0 space-y-5">
        {config.groups.map((group) => (
          <div key={group.label}>
            <p className={`mb-2.5 px-3 text-[10px] font-semibold tracking-[0.14em] uppercase ${dark ? "text-sidebar-muted" : "text-ink-muted"}`}>{group.label}</p>
            <div className="space-y-1">
              {group.items.map(({ to, label, icon: Icon, end }) => (
                <NavLink key={to} to={to} end={end} className={link} onMouseEnter={() => preload(to)} onFocus={() => preload(to)}>
                  {({ isActive: active }) => (
                    <>
                      <span className={iconTile(active)}>
                        <Icon aria-hidden="true" className="h-[18px] w-[18px]" />
                      </span>
                      {label}
                      {to === "/notifications" && <UnreadCount dark={dark} active={active} />}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {promo && <PromoCard promo={promo} dark={dark} />}

      <div className={`relative mt-auto flex items-center gap-2.5 pt-5 ${dark ? "border-t border-white/10" : "-mx-4 mt-6 border-t border-line px-4 py-4"}`}>
        <NavLink to="/profile" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg">
          <span className={`grid h-[38px] w-[38px] shrink-0 place-items-center rounded-full text-sm font-bold ring-2 ${dark ? "bg-tone-mint text-brand-600 ring-mint/40" : "bg-brand-50 text-brand-600 ring-brand-100"}`}>
            {initials(user.fullName)}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold">{user.fullName}</span>
            <span className={`block text-[10px] ${dark ? "text-sidebar-muted" : "text-ink-muted"}`}>{config.account}</span>
          </span>
        </NavLink>
        <button
          type="button"
          onClick={onLogout}
          disabled={loggingOut}
          aria-label="Log out"
          title="Log out"
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg transition-colors disabled:opacity-50 ${dark ? "text-sidebar-muted hover:bg-white/10 hover:text-white" : "text-ink-muted hover:bg-red-50 hover:text-red-600"}`}
        >
          <LogOut aria-hidden="true" className="h-[18px] w-[18px]" />
        </button>
      </div>
    </aside>
  );
}

// Soft gradient, dot pattern and blurred shapes behind the top of every page.
function PageBackdrop({ dark }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[340px] overflow-hidden">
      <div className={`absolute inset-0 bg-gradient-to-b ${dark ? "from-tone-mint/70" : "from-brand-50"} to-transparent`} />
      <div className="bg-dots fade-mask-radial absolute inset-0 opacity-70" />
      <div className={`absolute -top-24 right-[8%] h-72 w-72 rounded-full blur-3xl ${dark ? "bg-mint/20" : "bg-brand-200/50"}`} />
      <div className="absolute top-10 right-[30%] h-40 w-40 rounded-full bg-tone-lavender/70 blur-3xl" />
      <svg className="absolute -top-28 -right-16 h-[420px] w-[420px] text-brand-200/60 motion-safe:animate-spin-slow" viewBox="0 0 200 200" fill="none">
        <circle cx="100" cy="100" r="98" stroke="currentColor" strokeDasharray="2 6" />
        <circle cx="100" cy="100" r="72" stroke="currentColor" />
        <circle cx="100" cy="100" r="46" stroke="currentColor" strokeDasharray="1 5" />
      </svg>
    </div>
  );
}

export default function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [loggingOut, setLoggingOut] = useState(false);
  const config = NAV[user.role];
  const dark = user.role === "CUSTOMER";
  const allItems = config.groups.flatMap((g) => g.items);
  const current = allItems.find((i) => isActive(i, pathname)) ?? allItems[0];
  const mobileItems = config.mobile.map((to) => allItems.find((i) => i.to === to));

  // Fetch the role's main pages (code and data) in the background once the current page has loaded.
  useEffect(() => {
    const run = () => config.mobile.forEach(preload);
    const id = "requestIdleCallback" in window ? window.requestIdleCallback(run, { timeout: 3000 }) : window.setTimeout(run, 1500);
    return () => ("cancelIdleCallback" in window ? window.cancelIdleCallback(id) : window.clearTimeout(id));
  }, [config]);

  const CurrentIcon = current.icon;
  const promo = PROMO[user.role];

  async function handleLogout() {
    setLoggingOut(true);
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <NotificationsProvider>
      <div className={`min-h-dvh ${dark ? "theme-customer" : ""}`}>
        <Sidebar config={config} user={user} dark={dark} onLogout={handleLogout} loggingOut={loggingOut} />

        <div className="lg:pl-[256px]">
          <header className="sticky top-0 z-20 border-b border-line/80 bg-white/75 backdrop-blur-xl backdrop-saturate-150">
            <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:h-[72px] lg:px-9">
              <NavLink to={allItems[0].to} aria-label="ProntoGo home" className="lg:hidden">
                <Logo compact />
              </NavLink>
              <div className="hidden min-w-0 items-center gap-3 lg:flex">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
                  <CurrentIcon aria-hidden="true" className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-bold">
                    {greeting()}, {user.fullName.split(" ")[0]} <span aria-hidden="true">👋</span>
                  </p>
                  <p className="truncate text-xs text-ink-muted">
                    {new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })} · {current.info}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
                {promo && pathname !== allItems[0].to && !pathname.startsWith(promo.section) && (
                  <NavLink
                    to={promo.to}
                    onMouseEnter={() => preload(promo.to)}
                    className="hidden min-h-10 items-center gap-2 rounded-lg bg-brand-gradient px-4 text-sm font-semibold text-white shadow-lift transition-transform hover:-translate-y-0.5 xl:inline-flex"
                  >
                    <promo.icon aria-hidden="true" className="h-4 w-4" /> {promo.cta}
                  </NavLink>
                )}
                <NotificationBell />
                <NavLink
                  to="/profile"
                  aria-label="Your profile"
                  className={`hidden h-10 w-10 place-items-center rounded-full text-sm font-bold ring-2 ring-offset-2 transition-transform hover:scale-105 sm:grid ${dark ? "bg-tone-mint text-brand-600 ring-mint/50" : "bg-brand-50 text-brand-600 ring-brand-200"}`}
                >
                  {initials(user.fullName)}
                </NavLink>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  aria-label="Log out"
                  title="Log out"
                  className="grid h-11 w-11 place-items-center rounded-lg text-ink-secondary hover:bg-page hover:text-ink disabled:opacity-50 lg:hidden"
                >
                  <LogOut aria-hidden="true" className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div aria-hidden="true" className="h-px bg-gradient-to-r from-transparent via-brand-400/50 to-transparent" />
          </header>

          <main className="relative isolate mx-auto w-full max-w-[1400px] px-4 pt-6 pb-28 sm:px-6 lg:px-9 lg:pt-8 lg:pb-10">
            <PageBackdrop dark={dark} />
            <Suspense fallback={<PageSkeleton />}>
              <div key={pathname} className="animate-page-in">
                <Outlet />
              </div>
            </Suspense>
          </main>
        </div>

        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-20 flex h-[68px] items-center border-t border-line/80 bg-white/85 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-12px_rgb(15_23_42/0.12)] backdrop-blur-xl lg:hidden"
        >
          {mobileItems.map(({ to, label, icon: Icon, end }) => {
            const raised = to === "/app/request/new";
            return (
              <NavLink
                key={to}
                to={to}
                end={end}
                onTouchStart={() => preload(to)}
                className={({ isActive: active }) =>
                  `relative flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] transition-colors ${active ? "font-bold text-brand-600" : "font-medium text-ink-muted"}`
                }
              >
                {({ isActive: active }) => (
                  <>
                    {!raised && (
                      <span aria-hidden="true" className={`absolute top-0 h-[3px] rounded-b-full bg-brand-600 transition-all duration-300 ${active ? "w-8 opacity-100" : "w-0 opacity-0"}`} />
                    )}
                    {raised ? (
                      <span className="relative -mt-6 grid h-12 w-12 place-items-center rounded-2xl bg-brand-gradient text-white shadow-lift ring-4 ring-white">
                        <span aria-hidden="true" className="absolute inset-0 rounded-2xl bg-brand-500/40 motion-safe:animate-pulse-ring" />
                        <Icon aria-hidden="true" className="relative h-5 w-5" />
                      </span>
                    ) : (
                      <span className={`grid h-8 w-12 place-items-center rounded-full transition-colors ${active ? "bg-brand-50" : ""}`}>
                        <Icon aria-hidden="true" className="h-5 w-5" />
                      </span>
                    )}
                    <span className="max-w-full truncate px-0.5 leading-none">{MOBILE_LABEL[to] ?? label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>
    </NotificationsProvider>
  );
}

