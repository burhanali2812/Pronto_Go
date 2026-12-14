import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Bell, BellRing, BriefcaseBusiness, CheckCheck, ChevronRight, CircleCheckBig, HandCoins, Inbox, Navigation, Receipt, Search, ShieldCheck, Wallet, Wrench } from "lucide-react";
import { useNotifications } from "../context/NotificationsContext.jsx";
import { enablePush, pushSupport } from "../services/firebase.js";
import Card from "../components/ui/Card.jsx";
import Button from "../components/ui/Button.jsx";
import Alert from "../components/ui/Alert.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import { ListSkeleton } from "../components/ui/PageSkeleton.jsx";

// One icon + tint per kind of notification so the list scans quickly.
// Most specific prefix first: job steps get their own icon, everything else falls back by family.
const KINDS = [
  ["JOB_ON_THE_WAY", Navigation, "bg-tone-blue text-brand-600"],
  ["JOB_INSPECTION", Search, "bg-tone-blue text-brand-600"],
  ["JOB_IN_PROGRESS", Wrench, "bg-tone-lavender text-lilac-ink"],
  ["JOB_COMPLETED", CircleCheckBig, "bg-tone-mint text-mint-700"],
  ["JOB_PAID", Wallet, "bg-tone-mint text-mint-700"],
  ["JOB_FEE_PAID", Wallet, "bg-tone-mint text-mint-700"],
  ["JOB_PRICE", Receipt, "bg-tone-yellow text-peach-ink"],
  ["JOB", BriefcaseBusiness, "bg-tone-lavender text-lilac-ink"],
  ["OFFER", HandCoins, "bg-tone-mint text-mint-700"],
  ["REQUEST", Inbox, "bg-tone-blue text-brand-600"],
  ["PRICE", Receipt, "bg-tone-yellow text-peach-ink"],
  ["VERIFICATION", ShieldCheck, "bg-tone-peach text-orange-700"],
];
function kindOf(type = "") {
  const k = KINDS.find(([prefix]) => type.startsWith(prefix));
  return k ? { Icon: k[1], cls: k[2] } : { Icon: Bell, cls: "bg-page text-ink-secondary" };
}

const timeAgo = (d) => {
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} hr ago`;
  return new Date(d).toLocaleDateString(undefined, { dateStyle: "medium" });
};

// Explains the benefit first; the browser permission prompt appears only after the tap.
function PushCard() {
  const [state, setState] = useState(null); // unsupported | default | granted | denied
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    pushSupport().then(setState);
  }, []);

  async function enable() {
    setBusy(true);
    setError("");
    try {
      setState(await enablePush());
    } catch {
      setError("Could not turn on notifications. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!state || state === "granted")
    return state === "granted" ? (
      <p className="flex items-center gap-2 text-sm font-medium text-teal">
        <BellRing aria-hidden="true" className="h-4 w-4" /> Phone and browser alerts are on for this device.
      </p>
    ) : null;
  if (state === "unsupported") return <p className="text-sm text-ink-muted">This browser cannot show alerts when ProntoGo is closed. You will still see everything here.</p>;
  if (state === "denied") {
    return (
      <Alert type="info" title="Alerts are blocked">
        You blocked notifications for this site. To get alerts, allow notifications in your browser's site settings. You will still see everything here.
      </Alert>
    );
  }
  return (
    <Card>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-tone-lavender text-brand-600">
          <BellRing aria-hidden="true" className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h2 className="font-semibold">Get alerts when the app is closed</h2>
          <p className="mt-1 text-sm text-ink-secondary">Know right away about new offers, requests, job steps and price changes, even when ProntoGo is not open.</p>
        </div>
      </div>
      <Alert type="error" className="mt-3">{error}</Alert>
      <Button onClick={enable} loading={busy} className="mt-4 w-full sm:w-auto">
        Turn on alerts
      </Button>
    </Card>
  );
}

export default function NotificationsPage() {
  const { items, unreadCount, hasMore, status, loadMore, markRead, markAllRead } = useNotifications();
  const navigate = useNavigate();
  const [loadingMore, setLoadingMore] = useState(false);

  function open(n) {
    if (!n.readAt) markRead(n.id);
    if (n.link?.startsWith("/")) navigate(n.link);
  }

  async function more() {
    setLoadingMore(true);
    try {
      await loadMore();
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div className="max-w-4xl space-y-5">
      <PageHeader
        icon={Bell}
        title="Notifications"
        subtitle={unreadCount > 0 ? `${unreadCount} unread` : "You're all caught up."}
        actions={
          unreadCount > 0 && (
            <Button variant="secondary" onClick={markAllRead}>
              <CheckCheck aria-hidden="true" className="h-4 w-4" /> Mark all as read
            </Button>
          )
        }
      />
      <PushCard />
      {status === "loading" && (
          <ListSkeleton label="Loading notifications…" />
)}
      {status === "error" && <Alert type="error">Could not load notifications. Check your connection and refresh.</Alert>}
      {status === "ready" && items.length === 0 && <EmptyState icon={Bell} title="No notifications yet" text="Offers, job updates and price changes will show up here." />}
      {items.length > 0 && (
        <ul className="overflow-hidden rounded-3xl border border-line/70 bg-surface shadow-card stagger">
          {items.map((n) => {
            const { Icon, cls } = kindOf(n.type);
            const unread = !n.readAt;
            return (
              <li key={n.id} className="border-b border-line last:border-b-0">
                <button
                  type="button"
                  onClick={() => open(n)}
                  className={`relative flex w-full items-start gap-3.5 px-4 py-4 text-left transition-colors hover:bg-page sm:px-5 ${unread ? "bg-brand-50/40" : ""}`}
                >
                  {unread && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px] bg-brand-600" />}
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${cls}`}>
                    <Icon aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className={unread ? "font-semibold" : "font-medium text-ink-secondary"}>{n.title}</span>
                      <span className="text-xs text-ink-muted">{timeAgo(n.createdAt)}</span>
                    </span>
                    <span className="mt-0.5 block text-sm break-words text-ink-secondary">{n.body}</span>
                    {unread && <span className="sr-only">Unread</span>}
                  </span>
                  {n.link?.startsWith("/") && <ChevronRight aria-hidden="true" className="mt-2.5 h-4 w-4 shrink-0 text-ink-muted" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {hasMore && (
        <Button variant="secondary" onClick={more} loading={loadingMore} className="w-full">
          Show older
        </Button>
      )}
    </div>
  );
}
