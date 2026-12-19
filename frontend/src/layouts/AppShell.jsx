import { Suspense, useCallback, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import {
  Bell,
  Briefcase,
  ClipboardList,
  Flag,
  History,
  Home,
  Inbox,
  LayoutDashboard,
  LogOut,
  Plus,
  Scale,
  Settings2,
  ShieldCheck,
  Sparkles,
  Store,
  UserPlus,
  UserRound,
  Users,
  Wrench,
} from "lucide-react";
import Logo from "../components/Logo.jsx";
import LogoutDialog from "../components/LogoutDialog.jsx";
import NotificationBell from "../components/NotificationBell.jsx";
import ThemeToggle from "../components/ThemeToggle.jsx";
import { NotificationsProvider, useNotifications } from "../context/NotificationsContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useNewRequestCount } from "../hooks/useNewRequestCount.js";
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
          { to: "/provider/penalties", label: "Penalties", icon: Scale, info: "Dues, penalties and the rules" },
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
          { to: "/admin/reports", label: "Reports", icon: Flag, info: "Problems reported by customers" },
          { to: "/admin/penalties", label: "Penalties", icon: Scale, info: "Penalty rules and dues" },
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
    <span className={`ml-auto rounded-full px-2 py-0.5 text-[10px] font-bold ${active ? (dark ? "bg-brand-600 text-white" : "bg-lime text-lime-ink") : dark ? "bg-lime text-lime-ink" : "bg-brand-600 text-white"}`}>
      {unreadCount > 99 ? "99+" : unreadCount}
    </span>
  );
}

// Red bell with the number of customer requests the provider has not opened yet. `compact` = phone bar (number only).
function NewRequestsBadge({ count, compact = false }) {
  if (!count) return null;
  const shown = count > 99 ? "99+" : count;
  const label = `${count} new ${count === 1 ? "request" : "requests"}`;
  if (compact) {
    return (
      <span role="img" aria-label={label} className="absolute top-1 left-[calc(50%+6px)] grid h-[18px] min-w-[18px] place-items-center rounded-full bg-red-600 px-1 text-[10px] leading-none font-bold text-white ring-2 ring-surface">
        {shown}
      </span>
    );
  }
  return (
    <span role="img" aria-label={label} title={label} className="relative ml-auto inline-flex items-center gap-1 rounded-full bg-red-600 px-2 py-1 text-[11px] leading-none font-bold text-white">
      <Bell aria-hidden="true" className="h-3 w-3 origin-top fill-current motion-safe:animate-wiggle" /> {shown}
    </span>
  );
}

function PromoCard({ promo, dark }) {
  const Icon = promo.icon;
  return (
    <div className={`relative mt-5 shrink-0 overflow-hidden rounded-2xl p-3.5 ${dark ? "bg-white/[0.07] ring-1 ring-white/10" : "bg-hero text-white"}`}>
      <span aria-hidden="true" className="absolute -top-10 -right-8 h-28 w-28 rounded-full bg-brand-500/50 blur-2xl" />
      <span aria-hidden="true" className="absolute -bottom-12 -left-6 h-24 w-24 rounded-full bg-sky/40 blur-2xl" />
      <span className="relative grid h-9 w-9 place-items-center rounded-xl bg-lime text-lime-ink motion-safe:animate-float-slow">
        <Icon aria-hidden="true" className="h-[18px] w-[18px]" />
      </span>
      <p className="relative mt-3 text-sm font-bold">{promo.title}</p>
      <p className="relative mt-1 text-xs leading-relaxed text-white/70 [@media(max-height:900px)]:hidden">{promo.text}</p>
      <NavLink
        to={promo.to}
        onMouseEnter={() => preload(promo.to)}
        className="relative mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-bold text-navy-900 transition-transform hover:-translate-y-0.5"
      >
        <Sparkles aria-hidden="true" className="h-3.5 w-3.5 text-brand-600" /> {promo.cta}
      </NavLink>
    </div>
  );
}

// Floating panel sidebar: deep indigo for customers, white for the other roles. Active item = solid pill.
function Sidebar({ config, user, dark, newRequests, onLogout, loggingOut }) {
  const link = ({ isActive: active }) =>
    `group relative flex min-h-10 items-center gap-3 rounded-full px-3.5 text-[13.5px] transition-all duration-200 ${
      dark
        ? active
          ? "bg-white font-bold text-navy-900 shadow-lift"
          : "font-medium text-sidebar-muted hover:bg-white/[0.08] hover:text-white"
        : active
          ? "bg-navy-900 font-bold text-white shadow-lift"
          : "font-medium text-ink-secondary hover:bg-page hover:text-ink"
    }`;
  const iconCls = (active) =>
    `h-[19px] w-[19px] shrink-0 transition-transform duration-200 group-hover:scale-110 ${active ? (dark ? "text-brand-600" : "text-lime") : ""}`;
  const promo = PROMO[user.role];

  return (
    <aside
      className={`fixed top-3 bottom-3 left-3 z-30 hidden w-[248px] no-scrollbar flex-col overflow-y-auto rounded-3xl px-4 pt-6 pb-4 lg:flex ${dark ? "bg-hero text-white shadow-lift" : "border border-line/70 bg-surface shadow-card"}`}
    >
      {dark && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl">
          <div className="bg-grid absolute inset-0 opacity-40" />
        </div>
      )}

      <NavLink to={config.groups[0].items[0].to} aria-label="ProntoGo home" className="relative px-1.5">
        <Logo light={dark} tagline fullClass="h-10" />
      </NavLink>
      <p className={`relative mt-3.5 mb-4 ml-1.5 inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold tracking-[0.12em] uppercase ${dark ? "bg-white/[0.08] text-lime" : "bg-lilac text-lilac-ink"}`}>
        <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${dark ? "bg-lime" : "bg-lilac-ink"}`} />
        {config.workspace}
      </p>

      <nav aria-label="Main" className="relative shrink-0 space-y-4">
        {config.groups.map((group) => (
          <div key={group.label}>
            <p className={`mb-2 px-3.5 text-[10px] font-bold tracking-[0.14em] uppercase ${dark ? "text-sidebar-muted/80" : "text-ink-muted"}`}>{group.label}</p>
            <div className="space-y-1">
              {group.items.map(({ to, label, icon: Icon, end }) => (
                <NavLink key={to} to={to} end={end} className={link} onMouseEnter={() => preload(to)} onFocus={() => preload(to)}>
                  {({ isActive: active }) => (
                    <>
                      <Icon aria-hidden="true" className={iconCls(active)} />
                      {label}
                      {to === "/notifications" && <UnreadCount dark={dark} active={active} />}
                      {to === "/provider/requests" && <NewRequestsBadge count={newRequests} />}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {promo && <PromoCard promo={promo} dark={dark} />}

      <div className="mt-auto shrink-0 pt-5" />
      <div className={`relative flex shrink-0 items-center gap-2.5 rounded-2xl p-2 ${dark ? "bg-white/[0.06] ring-1 ring-white/10" : "bg-page"}`}>
        <NavLink to="/profile" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl">
          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-bold ${dark ? "bg-lime text-lime-ink" : "bg-navy-900 text-white"}`}>
            {initials(user.fullName)}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-xs font-bold">{user.fullName}</span>
            <span className={`block text-[10px] ${dark ? "text-sidebar-muted" : "text-ink-muted"}`}>{config.account}</span>
          </span>
        </NavLink>
      </div>
      <button
        type="button"
        onClick={onLogout}
        disabled={loggingOut}
        className={`mt-2 flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-2xl text-sm font-semibold transition-colors disabled:opacity-50 ${dark ? "text-sidebar-muted ring-1 ring-white/10 hover:bg-white/10 hover:text-white" : "border border-line/80 bg-surface text-ink-secondary hover:border-red-200 hover:bg-red-50 hover:text-red-600"}`}
      >
        <LogOut aria-hidden="true" className="h-4 w-4" /> Log out
      </button>
    </aside>
  );
}

// Soft colour glows behind the top of every page (violet + sky), no busy patterns.
function PageBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[360px] overflow-hidden">
      <div className="absolute -top-32 right-[6%] h-80 w-80 rounded-full bg-brand-200/60 blur-3xl" />
      <div className="absolute -top-20 right-[32%] h-56 w-56 rounded-full bg-mint-100/80 blur-3xl" />
      <div className="absolute top-0 -left-20 h-48 w-48 rounded-full bg-tone-peach/70 blur-3xl" />
    </div>
  );
}

export default function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [askLogout, setAskLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const config = NAV[user.role];
  const newRequests = useNewRequestCount(user.role === "PROVIDER", pathname);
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

  const openLogout = useCallback(() => setAskLogout(true), []);
  const closeLogout = useCallback(() => setAskLogout(false), []);

  // The session is cleared even if the server call fails, so always go to the sign-in page.
  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
    } catch {
      // already signed out locally
    }
    navigate("/login", { replace: true });
  }

  return (
    <NotificationsProvider>
      <div className={`min-h-dvh ${dark ? "theme-customer" : ""}`}>
        <Sidebar config={config} user={user} dark={dark} newRequests={newRequests} onLogout={openLogout} loggingOut={loggingOut} />

        <div className="relative isolate lg:pl-[264px]">
          <PageBackdrop />
          <header className="sticky top-0 z-20 bg-page/70 backdrop-blur-xl backdrop-saturate-150">
            <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:h-[84px] lg:px-8">
              <NavLink to={allItems[0].to} aria-label="ProntoGo home" className="lg:hidden">
                <Logo compact />
              </NavLink>
              <div className="hidden min-w-0 items-center gap-3 rounded-full border border-line/70 bg-surface/80 py-1.5 pr-5 pl-1.5 shadow-card backdrop-blur-xl lg:flex">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-gradient text-white">
                  <CurrentIcon aria-hidden="true" className="h-[18px] w-[18px]" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">
                    {greeting()}, {user.fullName.split(" ")[0]} <span aria-hidden="true">👋</span>
                  </p>
                  <p className="truncate text-[11px] text-ink-muted">
                    {new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })} · {current.info}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
                {promo && pathname !== allItems[0].to && !pathname.startsWith(promo.section) && (
                  <NavLink
                    to={promo.to}
                    onMouseEnter={() => preload(promo.to)}
                    className="hidden min-h-11 items-center gap-2 rounded-full bg-brand-600 px-5 text-sm font-bold text-white shadow-brand transition-transform hover:-translate-y-0.5 xl:inline-flex"
                  >
                    <promo.icon aria-hidden="true" className="h-4 w-4" /> {promo.cta}
                  </NavLink>
                )}
                <ThemeToggle />
                <NotificationBell />
                <NavLink
                  to="/profile"
                  aria-label="Your profile"
                  className="hidden h-11 w-11 place-items-center rounded-full bg-navy-900 text-sm font-bold text-white ring-4 ring-surface transition-transform hover:scale-105 sm:grid"
                >
                  {initials(user.fullName)}
                </NavLink>
                <button
                  type="button"
                  onClick={openLogout}
                  disabled={loggingOut}
                  className="inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-line/70 bg-surface px-3 text-sm sm:px-3.5 font-semibold text-ink-secondary hover:border-red-200 hover:text-red-600 disabled:opacity-50 lg:hidden"
                >
                  <LogOut aria-hidden="true" className="h-[18px] w-[18px]" /> <span className="max-sm:sr-only">Log out</span>
                </button>
              </div>
            </div>
          </header>

          <main className="relative mx-auto w-full max-w-[1400px] px-4 pt-4 pb-32 sm:px-6 lg:px-8 lg:pt-2 lg:pb-10">
            <Suspense fallback={<PageSkeleton />}>
              <div key={pathname} className="animate-page-in">
                <Outlet />
              </div>
            </Suspense>
          </main>
        </div>

        {/* Phones and tablets: floating pill navigation */}
        <nav
          aria-label="Main"
          className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 flex h-[66px] items-center rounded-full border border-line/60 bg-surface/90 px-1.5 shadow-lift backdrop-blur-xl lg:hidden"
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
                  `relative flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[10.5px] transition-colors ${active ? "font-bold text-ink" : "font-medium text-ink-muted"}`
                }
              >
                {({ isActive: active }) => (
                  <>
                    {raised ? (
                      <span className="relative -mt-7 grid h-[52px] w-[52px] place-items-center rounded-full bg-brand-gradient text-white shadow-brand ring-4 ring-page">
                        <span aria-hidden="true" className="absolute inset-0 rounded-full bg-brand-500/40 motion-safe:animate-pulse-ring" />
                        <Icon aria-hidden="true" className="relative h-5 w-5" />
                      </span>
                    ) : (
                      <span className={`grid h-8 w-12 place-items-center rounded-full transition-all duration-200 ${active ? "bg-navy-900 text-lime" : ""}`}>
                        <Icon aria-hidden="true" className="h-[19px] w-[19px]" />
                      </span>
                    )}
                    {to === "/provider/requests" && <NewRequestsBadge count={newRequests} compact />}
                    <span className="max-w-full truncate px-0.5 leading-none">{MOBILE_LABEL[to] ?? label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <LogoutDialog open={askLogout} onClose={closeLogout} onConfirm={handleLogout} busy={loggingOut} large={user.role === "WORKER"} />
      </div>
    </NotificationsProvider>
  );
}

